// Color quantization: k-means in CIELAB, then (optionally) snap to real DMC
// thread colors using CIEDE2000.
import dmcRaw from '../data/dmc.json';
import { rgbToLab, labToRgb, deltaE2000, deltaE76 } from './color.js';

export const DMC = dmcRaw.map(([code, name, r, g, b]) => ({
  code: String(code),
  name,
  rgb: [r, g, b],
  lab: rgbToLab(r, g, b),
}));

/** Index used for cells outside a round/oval shape (left blank). */
export const EMPTY = 65535;

/** 1 = inside the shape. rect -> null (everything inside). */
export function shapeMask(shape, w, h) {
  if (shape !== 'round' && shape !== 'oval') return null;
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const v = ((y + 0.5) / h) * 2 - 1;
    for (let x = 0; x < w; x++) {
      const u = ((x + 0.5) / w) * 2 - 1;
      m[y * w + x] = u * u + v * v <= 1 ? 1 : 0;
    }
  }
  return m;
}

/** Copy only the masked-in Lab triples (for k-means). */
function insideLab(lab, count, mask, weights = null) {
  if (!mask) return { lab, count, weights };
  let n = 0;
  for (let i = 0; i < count; i++) if (mask[i]) n++;
  const out = new Float32Array(n * 3);
  const w = weights ? new Float32Array(n) : null;
  let j = 0;
  for (let i = 0; i < count; i++) {
    if (!mask[i]) continue;
    if (w) w[j / 3] = weights[i];
    out[j++] = lab[i * 3]; out[j++] = lab[i * 3 + 1]; out[j++] = lab[i * 3 + 2];
  }
  return { lab: out, count: n, weights: w };
}

/**
 * Importance of each pixel when choosing colors: the subject (from the
 * background-removal alpha) or, without it, the center of the image gets
 * more palette colors, so faces/eyes keep detail at low color counts.
 */
export function importanceWeights(source, w, h) {
  const out = new Float32Array(w * h);
  if (source.__subject) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source.__subject, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < w * h; i++) out[i] = 1 + 2.5 * (d[i * 4 + 3] / 255);
    return out;
  }
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h - 0.45;
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w - 0.5;
      out[y * w + x] = 1 + 1.5 * Math.exp(-(u * u + v * v) / (2 * 0.22 * 0.22));
    }
  }
  return out;
}

/** Easy / balanced / detail presets ("how easy to stitch"). */
export const EASE = {
  detail: { confettiPasses: 0, maxDelta: 0, minShare: 0, pbnArea: 0.00012, pbnMajority: 1 },
  balanced: { confettiPasses: 1, maxDelta: 22, minShare: 0.0008, pbnArea: 0.0003, pbnMajority: 2 },
  easy: { confettiPasses: 2, maxDelta: 34, minShare: 0.004, pbnArea: 0.0007, pbnMajority: 3 },
  // Photorealistic ("professional kit"): keeps every nuance and blends
  // neighbouring threads with error diffusion, like commercial charts.
  photo: { confettiPasses: 0, maxDelta: 0, minShare: 0, dither: 0.75, pbnArea: 0.0001, pbnMajority: 1 },
};

/**
 * Serpentine Floyd–Steinberg error diffusion in CIELAB. Mixing neighbouring
 * threads this way reproduces gradients (fur, skin, sky) far better than
 * flat color areas.
 */
function ditherAssign(lab, w, h, palette, mask, strength) {
  const n = w * h;
  const buf = new Float32Array(lab);
  const out = new Uint16Array(n);
  const P = palette.map((p) => p.lab);
  const clamp = (v) => (v > 24 ? 24 : v < -24 ? -24 : v);
  for (let y = 0; y < h; y++) {
    const ltr = y % 2 === 0;
    for (let k = 0; k < w; k++) {
      const x = ltr ? k : w - 1 - k;
      const i = y * w + x;
      if (mask && !mask[i]) { out[i] = EMPTY; continue; }
      const L = buf[i * 3], a = buf[i * 3 + 1], b = buf[i * 3 + 2];
      let best = 0, bd = Infinity;
      for (let c = 0; c < P.length; c++) {
        const dl = L - P[c][0], da = a - P[c][1], db = b - P[c][2];
        const d = dl * dl + da * da + db * db;
        if (d < bd) { bd = d; best = c; }
      }
      out[i] = best;
      const eL = clamp((L - P[best][0]) * strength), eA = clamp((a - P[best][1]) * strength), eB = clamp((b - P[best][2]) * strength);
      const push = (xx, yy, f) => {
        if (xx < 0 || xx >= w || yy >= h) return;
        const j = (yy * w + xx) * 3;
        buf[j] += eL * f; buf[j + 1] += eA * f; buf[j + 2] += eB * f;
      };
      const dx = ltr ? 1 : -1;
      push(x + dx, y, 7 / 16);
      push(x - dx, y + 1, 3 / 16);
      push(x, y + 1, 5 / 16);
      push(x + dx, y + 1, 1 / 16);
    }
  }
  return out;
}

/** Merge colors used by fewer than `minShare` of the cells into their nearest neighbour color. */
export function dropRareColors(indices, palette, minShare) {
  if (!minShare) return indices;
  const counts = new Array(palette.length).fill(0);
  let total = 0;
  for (const v of indices) if (v !== EMPTY) { counts[v]++; total++; }
  const min = Math.max(3, total * minShare);
  const keep = palette.map((_, i) => counts[i] >= min);
  if (!keep.some(Boolean)) return indices;
  const remap = palette.map((p, i) => {
    if (keep[i]) return i;
    let best = i, bd = Infinity;
    palette.forEach((q, j) => {
      if (!keep[j]) return;
      const e = deltaE2000(p.lab, q.lab);
      if (e < bd) { bd = e; best = j; }
    });
    return best;
  });
  const out = new Uint16Array(indices.length);
  for (let i = 0; i < indices.length; i++) out[i] = indices[i] === EMPTY ? EMPTY : remap[indices[i]];
  return out;
}

/** Deterministic PRNG (mulberry32). */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Area-average resample of a canvas/image into w×h RGB(A) pixels.
 * Returns Uint8ClampedArray rgba.
 */
export function resampleToGrid(source, w, h) {
  const sw = source.width, sh = source.height;
  const c = document.createElement('canvas');
  c.width = sw; c.height = sh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0);
  const src = ctx.getImageData(0, 0, sw, sh).data;
  const out = new Uint8ClampedArray(w * h * 4);
  const sx = sw / w, sy = sh / h;
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1 && yy < sh; yy++) {
        let i = (yy * sw + x0) * 4;
        for (let xx = x0; xx < x1 && xx < sw; xx++, i += 4) {
          r += src[i]; g += src[i + 1]; b += src[i + 2]; n++;
        }
      }
      const o = (y * w + x) * 4;
      out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
    }
  }
  return out;
}

function toLabArray(rgba, count) {
  const lab = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [L, a, b] = rgbToLab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
    lab[i * 3] = L; lab[i * 3 + 1] = a; lab[i * 3 + 2] = b;
  }
  return lab;
}

/** k-means++ in Lab. Returns array of [L,a,b] centers sorted by size. */
export function kmeans(lab, count, k, { iterations = 16, maxSamples = 60000, seed = 7, weights = null } = {}) {
  const rand = rng(seed);
  // Subsample for speed.
  const step = Math.max(1, Math.floor(count / maxSamples));
  const idx = [];
  for (let i = 0; i < count; i += step) idx.push(i);
  const n = idx.length;
  const P = new Float32Array(n * 3);
  const Wt = new Float32Array(n);
  idx.forEach((s, j) => {
    P[j * 3] = lab[s * 3]; P[j * 3 + 1] = lab[s * 3 + 1]; P[j * 3 + 2] = lab[s * 3 + 2];
    Wt[j] = weights ? weights[s] : 1;
  });

  const C = [];
  const d2 = new Float32Array(n).fill(Infinity);
  let first = Math.floor(rand() * n);
  C.push([P[first * 3], P[first * 3 + 1], P[first * 3 + 2]]);
  while (C.length < k) {
    const c = C[C.length - 1];
    let sum = 0;
    for (let j = 0; j < n; j++) {
      const dl = P[j * 3] - c[0], da = P[j * 3 + 1] - c[1], db = P[j * 3 + 2] - c[2];
      const d = dl * dl + da * da + db * db;
      if (d < d2[j]) d2[j] = d;
      sum += d2[j] * Wt[j];
    }
    if (sum === 0) break; // fewer distinct colors than k
    let r = rand() * sum, pick = 0;
    for (let j = 0; j < n; j++) { r -= d2[j] * Wt[j]; if (r <= 0) { pick = j; break; } }
    C.push([P[pick * 3], P[pick * 3 + 1], P[pick * 3 + 2]]);
  }

  const assign = new Uint16Array(n);
  const sizes = new Float64Array(C.length);
  for (let it = 0; it < iterations; it++) {
    const acc = new Float64Array(C.length * 3);
    sizes.fill(0);
    let moved = 0;
    for (let j = 0; j < n; j++) {
      let best = 0, bd = Infinity;
      for (let c = 0; c < C.length; c++) {
        const dl = P[j * 3] - C[c][0], da = P[j * 3 + 1] - C[c][1], db = P[j * 3 + 2] - C[c][2];
        const d = dl * dl + da * da + db * db;
        if (d < bd) { bd = d; best = c; }
      }
      if (assign[j] !== best) moved++;
      assign[j] = best;
      const wj = Wt[j];
      sizes[best] += wj;
      acc[best * 3] += P[j * 3] * wj; acc[best * 3 + 1] += P[j * 3 + 1] * wj; acc[best * 3 + 2] += P[j * 3 + 2] * wj;
    }
    for (let c = 0; c < C.length; c++) {
      if (sizes[c] > 0) C[c] = [acc[c * 3] / sizes[c], acc[c * 3 + 1] / sizes[c], acc[c * 3 + 2] / sizes[c]];
    }
    if (it > 2 && moved < n * 0.001) break;
  }
  return C.map((c, i) => ({ lab: c, size: sizes[i] }))
    .filter((c) => c.size > 0)
    .sort((a, b) => b.size - a.size)
    .map((c) => c.lab);
}

/** Nearest DMC by CIEDE2000, skipping codes in `used`. */
export function nearestDmc(lab, used = new Set()) {
  let best = null, bd = Infinity;
  for (const d of DMC) {
    if (used.has(d.code)) continue;
    const e = deltaE2000(lab, d.lab);
    if (e < bd) { bd = e; best = d; }
  }
  return { ...best, deltaE: bd };
}

/** Assign every pixel to the closest palette entry (CIEDE2000). */
function assignPixels(lab, count, palette) {
  const out = new Uint16Array(count);
  const cache = new Map();
  for (let i = 0; i < count; i++) {
    const L = lab[i * 3], a = lab[i * 3 + 1], b = lab[i * 3 + 2];
    const key = ((L * 2) | 0) * 1e6 + (((a + 128) * 2) | 0) * 1e3 + (((b + 128) * 2) | 0);
    let best = cache.get(key);
    if (best === undefined) {
      let bd = Infinity;
      best = 0;
      for (let p = 0; p < palette.length; p++) {
        const e = deltaE2000([L, a, b], palette[p].lab);
        if (e < bd) { bd = e; best = p; }
      }
      cache.set(key, best);
    }
    out[i] = best;
  }
  return out;
}

/**
 * Remove "confetti": single isolated cells whose 8 neighbours mostly share
 * another color that is reasonably close. Makes patterns far easier to stitch.
 */
export function reduceConfetti(indices, w, h, palette, maxDelta = 22) {
  const out = new Uint16Array(indices);
  const counts = new Map();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, c = indices[i];
      if (c === EMPTY) continue;
      counts.clear();
      let same = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const n = indices[yy * w + xx];
        if (n === EMPTY) continue;
        if (n === c) same++;
        else counts.set(n, (counts.get(n) || 0) + 1);
      }
      if (same > 0) continue;
      let best = -1, bc = 0;
      for (const [n, k] of counts) if (k > bc) { bc = k; best = n; }
      if (best >= 0 && bc >= 4 && deltaE2000(palette[c].lab, palette[best].lab) < maxDelta) out[i] = best;
    }
  }
  return out;
}

/**
 * Build a grid pattern (cross-stitch / diamond painting) with DMC colors.
 * @param {HTMLCanvasElement} source composite image
 */
export function buildGridPattern(source, gridW, gridH, k, shape = 'rect', ease = 'balanced') {
  const E = EASE[ease] || EASE.balanced;
  const rgba = resampleToGrid(source, gridW, gridH);
  const count = gridW * gridH;
  const lab = toLabArray(rgba, count);
  const mask = shapeMask(shape, gridW, gridH);
  const inside = insideLab(lab, count, mask, importanceWeights(source, gridW, gridH));
  const centers = kmeans(inside.lab, inside.count, k, { weights: inside.weights });
  // Snap to DMC; avoid duplicates by taking next-nearest unused thread.
  const used = new Set();
  const palette = [];
  for (const c of centers) {
    const d = nearestDmc(c, used);
    if (!d.code) continue;
    used.add(d.code);
    palette.push({ code: d.code, name: d.name, rgb: d.rgb, lab: d.lab });
  }
  let indices = E.dither ? ditherAssign(lab, gridW, gridH, palette, mask, E.dither) : assignPixels(lab, count, palette);
  if (mask) for (let i = 0; i < count; i++) if (!mask[i]) indices[i] = EMPTY;
  indices = dropRareColors(indices, palette, E.minShare);
  for (let p = 0; p < E.confettiPasses; p++) indices = reduceConfetti(indices, gridW, gridH, palette, E.maxDelta);
  return { ...finalize(indices, palette, gridW, gridH), shape };
}

/** Free-color palette (paint by numbers) at arbitrary resolution. */
export function quantizeFree(rgba, w, h, k, mask = null, weights = null) {
  const count = w * h;
  const lab = toLabArray(rgba, count);
  const inside = insideLab(lab, count, mask, weights);
  const centers = kmeans(inside.lab, inside.count, k, { maxSamples: 30000, weights: inside.weights });
  const palette = centers.map((c) => {
    const rgb = labToRgb(c[0], c[1], c[2]);
    return { rgb, lab: rgbToLab(...rgb) };
  });
  // Fast assignment (ΔE76 is fine for free palette).
  const indices = new Uint16Array(count);
  for (let i = 0; i < count; i++) {
    const p = [lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]];
    let best = 0, bd = Infinity;
    for (let c = 0; c < palette.length; c++) {
      const e = deltaE76(p, palette[c].lab);
      if (e < bd) { bd = e; best = c; }
    }
    indices[i] = best;
  }
  return { indices, palette };
}

/** Drop unused colors, sort by usage, attach counts. */
export function finalize(indices, palette, w, h) {
  const counts = new Array(palette.length).fill(0);
  for (let i = 0; i < indices.length; i++) if (indices[i] !== EMPTY) counts[indices[i]]++;
  const order = palette.map((_, i) => i).filter((i) => counts[i] > 0).sort((a, b) => counts[b] - counts[a]);
  const remap = new Uint16Array(palette.length);
  order.forEach((old, n) => { remap[old] = n; });
  const out = new Uint16Array(indices.length);
  for (let i = 0; i < indices.length; i++) out[i] = indices[i] === EMPTY ? EMPTY : remap[indices[i]];
  return {
    width: w,
    height: h,
    total: counts.reduce((a, b) => a + b, 0),
    indices: out,
    palette: order.map((i) => ({ ...palette[i], count: counts[i] })),
  };
}
