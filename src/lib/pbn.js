// Paint by numbers: quantize, smooth, merge tiny regions, label regions and
// find a good spot to print each region's number.
import { resampleToGrid, quantizeFree, finalize, shapeMask, EMPTY, EASE, importanceWeights } from './quantize.js';

/**
 * Edge-preserving smoothing (iterated bilateral filter). Flattens texture
 * (grass, fur, water ripples) into paintable areas while keeping outlines
 * crisp, like a hand-drawn paint-by-numbers kit.
 */
function bilateral(rgba, w, h, radius = 3, sigmaC = 18, iters = 3) {
  const sC = -1 / (2 * sigmaC * sigmaC), sS = -1 / (2 * radius * radius);
  const spatial = [];
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
    if (dx * dx + dy * dy <= radius * radius) spatial.push([dx, dy, Math.exp((dx * dx + dy * dy) * sS)]);
  }
  let src = rgba;
  for (let it = 0; it < iters; it++) {
    const out = new Uint8ClampedArray(src.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const r0 = src[o], g0 = src[o + 1], b0 = src[o + 2];
        let r = 0, g = 0, b = 0, n = 0;
        for (const [dx, dy, ws] of spatial) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const i = (yy * w + xx) * 4;
          const dr = src[i] - r0, dg = src[i + 1] - g0, db = src[i + 2] - b0;
          const wt = ws * Math.exp((dr * dr + dg * dg + db * db) * sC);
          r += src[i] * wt; g += src[i + 1] * wt; b += src[i + 2] * wt; n += wt;
        }
        out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
      }
    }
    src = out;
  }
  return src;
}

function majority(ind, w, h, k) {
  const out = new Uint16Array(ind.length);
  const cnt = new Uint16Array(k);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      cnt.fill(0);
      let best = ind[y * w + x], bc = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy; if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx; if (xx < 0 || xx >= w) continue;
          const c = ind[yy * w + xx];
          const v = ++cnt[c];
          if (v > bc) { bc = v; best = c; }
        }
      }
      out[y * w + x] = bc >= 5 ? best : ind[y * w + x];
    }
  }
  return out;
}

/** 4-connected component labelling. Returns {labels, areas, colors}. */
function label(ind, w, h) {
  const labels = new Int32Array(w * h).fill(-1);
  const areas = [], colors = [];
  const stack = new Int32Array(w * h);
  let next = 0;
  for (let s = 0; s < w * h; s++) {
    if (labels[s] !== -1) continue;
    const c = ind[s];
    let sp = 0, area = 0;
    stack[sp++] = s; labels[s] = next;
    while (sp) {
      const p = stack[--sp]; area++;
      const x = p % w, y = (p / w) | 0;
      if (x > 0 && labels[p - 1] === -1 && ind[p - 1] === c) { labels[p - 1] = next; stack[sp++] = p - 1; }
      if (x < w - 1 && labels[p + 1] === -1 && ind[p + 1] === c) { labels[p + 1] = next; stack[sp++] = p + 1; }
      if (y > 0 && labels[p - w] === -1 && ind[p - w] === c) { labels[p - w] = next; stack[sp++] = p - w; }
      if (y < h - 1 && labels[p + w] === -1 && ind[p + w] === c) { labels[p + w] = next; stack[sp++] = p + w; }
    }
    areas.push(area); colors.push(c); next++;
  }
  return { labels, areas, colors };
}

/** Merge regions smaller than minArea into their most-bordering neighbour. */
function mergeSmall(ind, w, h, minArea, blocked = -1) {
  for (let pass = 0; pass < 6; pass++) {
    const { labels, areas, colors } = label(ind, w, h);
    const small = areas.map((a, i) => a < minArea && colors[i] !== blocked);
    if (!small.some(Boolean)) return { ind, labels, areas, colors };
    // For each small region count neighbour colors along its border.
    const border = new Map();
    for (let p = 0; p < w * h; p++) {
      const l = labels[p];
      if (!small[l]) continue;
      const x = p % w, y = (p / w) | 0;
      const nb = [];
      if (x > 0) nb.push(p - 1);
      if (x < w - 1) nb.push(p + 1);
      if (y > 0) nb.push(p - w);
      if (y < h - 1) nb.push(p + w);
      for (const q of nb) {
        const lq = labels[q];
        if (lq === l) continue;
        let m = border.get(l); if (!m) border.set(l, (m = new Map()));
        // prefer merging into big neighbours
        const wgt = areas[lq] >= minArea ? 3 : 1;
        if (colors[lq] === blocked) continue; // never merge into the blank outside
        m.set(colors[lq], (m.get(colors[lq]) || 0) + wgt);
      }
    }
    const target = new Map();
    for (const [l, m] of border) {
      let best = -1, bc = -1;
      for (const [c, n] of m) if (n > bc) { bc = n; best = c; }
      if (best >= 0) target.set(l, best);
    }
    const out = new Uint16Array(ind);
    for (let p = 0; p < w * h; p++) {
      const t = target.get(labels[p]);
      if (t !== undefined) out[p] = t;
    }
    ind = out;
  }
  const r = label(ind, w, h);
  return { ind, ...r };
}

/** Chamfer distance to region boundary; returns label placement points. */
function placeNumbers(labels, w, h, nLabels) {
  const INF = 1e9;
  const d = new Float32Array(w * h);
  for (let p = 0; p < w * h; p++) {
    const x = p % w, y = (p / w) | 0, l = labels[p];
    const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1 ||
      labels[p - 1] !== l || labels[p + 1] !== l || labels[p - w] !== l || labels[p + w] !== l;
    d[p] = edge ? 1 : INF;
  }
  const A = 1, B = 1.414;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x; let v = d[p];
    if (x > 0) v = Math.min(v, d[p - 1] + A);
    if (y > 0) {
      v = Math.min(v, d[p - w] + A);
      if (x > 0) v = Math.min(v, d[p - w - 1] + B);
      if (x < w - 1) v = Math.min(v, d[p - w + 1] + B);
    }
    d[p] = v;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const p = y * w + x; let v = d[p];
    if (x < w - 1) v = Math.min(v, d[p + 1] + A);
    if (y < h - 1) {
      v = Math.min(v, d[p + w] + A);
      if (x < w - 1) v = Math.min(v, d[p + w + 1] + B);
      if (x > 0) v = Math.min(v, d[p + w - 1] + B);
    }
    d[p] = v;
  }
  const best = new Array(nLabels).fill(null).map(() => ({ x: 0, y: 0, r: -1 }));
  for (let p = 0; p < w * h; p++) {
    const b = best[labels[p]];
    if (d[p] > b.r) { b.r = d[p]; b.x = p % w; b.y = (p / w) | 0; }
  }
  return { best, dist: d };
}

export function buildPbn(source, w, h, k, shape = 'rect', ease = 'balanced') {
  const E = EASE[ease] || EASE.balanced;
  let rgba = resampleToGrid(source, w, h);
  rgba = bilateral(rgba, w, h);
  const mask = shapeMask(shape, w, h);
  const q = quantizeFree(rgba, w, h, k, mask, importanceWeights(source, w, h));
  const OUT = q.palette.length; // temporary index for the blank outside
  const n = OUT + 1;
  // Keep the outside blank and never let it eat inside pixels.
  const impose = (next, prev) => {
    if (!mask) return next;
    for (let i = 0; i < next.length; i++) {
      if (!mask[i]) next[i] = OUT;
      else if (next[i] === OUT) next[i] = prev[i];
    }
    return next;
  };
  let ind = impose(new Uint16Array(q.indices), q.indices);
  for (let i = 0; i < E.pbnMajority; i++) ind = impose(majority(ind, w, h, n), ind);
  const minArea = Math.max(10, Math.round(w * h * E.pbnArea));
  const merged = mergeSmall(ind, w, h, minArea, mask ? OUT : -1);
  if (mask) for (let i = 0; i < merged.ind.length; i++) if (merged.ind[i] === OUT) merged.ind[i] = EMPTY;
  // Re-number palette by usage (1 = most used).
  const fin = finalize(merged.ind, q.palette, w, h);
  return { ...withRegions(fin), shape };
}

/** Label regions and place numbers (also used after color edits). */
export function withRegions(fin) {
  const { width: w, height: h } = fin;
  const { labels, colors } = label(fin.indices, w, h);
  const { best: spots, dist } = placeNumbers(labels, w, h, colors.length);
  const regions = spots.map((s, i) => ({ color: colors[i], x: s.x + 0.5, y: s.y + 0.5, r: s.r }));
  return { ...fin, regions, labels, dist };
}

/**
 * Number spots for one printed tile: every region visible in the tile gets
 * its own number, placed as far as possible from both its outline and the
 * tile edges (so regions split across sheets are numbered on each sheet).
 */
export function tileNumberSpots(pattern, rect) {
  const { width: W, labels, dist, regions } = pattern;
  const n = regions.length;
  const score = new Float32Array(n).fill(-1);
  const bx = new Int32Array(n), by = new Int32Array(n);
  const x1 = rect.x + rect.w, y1 = rect.y + rect.h;
  for (let y = rect.y; y < y1; y++) {
    const ey = Math.min(y - rect.y + 1, y1 - y);
    for (let x = rect.x; x < x1; x++) {
      const p = y * W + x, l = labels[p];
      const s = Math.min(dist[p], ey, x - rect.x + 1, x1 - x);
      if (s > score[l]) { score[l] = s; bx[l] = x; by[l] = y; }
    }
  }
  const out = [];
  for (let l = 0; l < n; l++) {
    if (score[l] < 1 || regions[l].color === EMPTY) continue;
    out.push({ color: regions[l].color, x: bx[l] + 0.5, y: by[l] + 0.5, r: score[l] });
  }
  return out;
}
