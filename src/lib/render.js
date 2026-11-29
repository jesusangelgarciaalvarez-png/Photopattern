// Shared canvas renderers used by the live preview and the PDF.
import { drawSymbol, canvasAdapter } from './symbols.js';
import { luminance, rgbToHex } from './color.js';
import { EMPTY } from './quantize.js';

export const GRID_SIZES = { small: 60, medium: 100, large: 150 };
export const PBN_SCALE = 4; // paint by numbers works at 4× the grid resolution

/** Grid dimensions for a given composite aspect (longest side = size). */
export function gridDims(size, aspectW, aspectH) {
  const base = GRID_SIZES[size] || 60;
  if (aspectW >= aspectH) return [base, Math.max(10, Math.round((base * aspectH) / aspectW))];
  return [Math.max(10, Math.round((base * aspectW) / aspectH)), base];
}

/** Pattern colors as an image, `px` pixels per cell (no smoothing). */
export function renderColorImage(pattern, px = 1) {
  const { width: w, height: h, indices, palette } = pattern;
  const small = document.createElement('canvas');
  small.width = w; small.height = h;
  const ctx = small.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const c = indices[i] === EMPTY ? [255, 255, 255] : palette[indices[i]].rgb;
    img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  if (px === 1) return small;
  const big = document.createElement('canvas');
  big.width = w * px; big.height = h * px;
  const b = big.getContext('2d');
  b.imageSmoothingEnabled = false;
  b.drawImage(small, 0, 0, big.width, big.height);
  return big;
}

/** Interactive grid preview: colors, grid lines, symbols. */
export function drawGridPreview(ctx, pattern, cell, { symbols = true, colors = true } = {}) {
  const { width: w, height: h, indices, palette } = pattern;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w * cell, h * cell);
  const symColors = palette.map((p) => (luminance(...p.rgb) < 0.22 ? '#fff' : '#1f2328'));
  const hex = palette.map((p) => rgbToHex(...p.rgb));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = indices[y * w + x];
      if (c === EMPTY) continue;
      if (colors) {
        ctx.fillStyle = hex[c];
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
      if (symbols && cell >= 9) {
        drawSymbol(canvasAdapter(ctx, colors ? symColors[c] : '#1f2328'), c, x * cell + cell / 2, y * cell + cell / 2, cell * 0.72);
      }
    }
  }
  if (cell >= 5) {
    for (let x = 0; x <= w; x++) {
      ctx.fillStyle = x % 10 === 0 ? 'rgba(20,20,20,0.75)' : 'rgba(40,40,40,0.18)';
      ctx.fillRect(x * cell - (x % 10 === 0 ? 1 : 0.5), 0, x % 10 === 0 ? 2 : 1, h * cell);
    }
    for (let y = 0; y <= h; y++) {
      ctx.fillStyle = y % 10 === 0 ? 'rgba(20,20,20,0.75)' : 'rgba(40,40,40,0.18)';
      ctx.fillRect(0, y * cell - (y % 10 === 0 ? 1 : 0.5), w * cell, y % 10 === 0 ? 2 : 1);
    }
  }
}

/**
 * Paint-by-numbers outline raster for a sub-rectangle of the work image.
 * rect = {x, y, w, h} in work pixels; scale = output px per work px.
 * Uses a bilinear "vote" upsampling so outlines follow smooth curves.
 */
export function renderPbnOutline(pattern, rect, scale, { fill = false, line = [70, 70, 70], fillAlpha = 1 } = {}) {
  const { width: W, height: H, labels, indices, palette } = pattern;
  const ow = Math.max(1, Math.round(rect.w * scale));
  const oh = Math.max(1, Math.round(rect.h * scale));
  const lab = new Int32Array(ow * oh);
  for (let Y = 0; Y < oh; Y++) {
    const v = rect.y + (Y + 0.5) / scale - 0.5;
    const y0 = Math.max(0, Math.min(H - 1, Math.floor(v)));
    const y1 = Math.min(H - 1, y0 + 1);
    const fy = Math.min(1, Math.max(0, v - y0));
    for (let X = 0; X < ow; X++) {
      const u = rect.x + (X + 0.5) / scale - 0.5;
      const x0 = Math.max(0, Math.min(W - 1, Math.floor(u)));
      const x1 = Math.min(W - 1, x0 + 1);
      const fx = Math.min(1, Math.max(0, u - x0));
      const a = labels[y0 * W + x0], b = labels[y0 * W + x1], c = labels[y1 * W + x0], d = labels[y1 * W + x1];
      const wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wc = (1 - fx) * fy, wd = fx * fy;
      let best = a, bw = wa + (b === a ? wb : 0) + (c === a ? wc : 0) + (d === a ? wd : 0);
      if (b !== a) { const s = wb + (c === b ? wc : 0) + (d === b ? wd : 0); if (s > bw) { bw = s; best = b; } }
      if (c !== a && c !== b) { const s = wc + (d === c ? wd : 0); if (s > bw) { bw = s; best = c; } }
      if (d !== a && d !== b && d !== c && wd > bw) best = d;
      lab[Y * ow + X] = best;
    }
  }
  // label -> color index
  const regionColor = pattern.regions.map((r) => r.color);
  const canvas = document.createElement('canvas');
  canvas.width = ow; canvas.height = oh;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(ow, oh);
  const data = img.data;
  const thick = scale >= 6 ? 2 : 1;
  for (let i = 0; i < ow * oh; i++) {
    let r = 255, g = 255, b = 255;
    if (fill && regionColor[lab[i]] !== EMPTY) {
      const p = palette[regionColor[lab[i]]].rgb;
      r = 255 + (p[0] - 255) * fillAlpha; g = 255 + (p[1] - 255) * fillAlpha; b = 255 + (p[2] - 255) * fillAlpha;
    }
    data[i * 4] = r; data[i * 4 + 1] = g; data[i * 4 + 2] = b; data[i * 4 + 3] = 255;
  }
  for (let Y = 0; Y < oh; Y++) {
    for (let X = 0; X < ow; X++) {
      const i = Y * ow + X, l = lab[i];
      const edge = (X < ow - 1 && lab[i + 1] !== l) || (Y < oh - 1 && lab[i + ow] !== l);
      if (!edge) continue;
      for (let t = 0; t < thick; t++) {
        for (const j of [i + t, i + t * ow]) {
          if (j >= ow * oh) continue;
          data[j * 4] = line[0]; data[j * 4 + 1] = line[1]; data[j * 4 + 2] = line[2];
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  void indices;
  return canvas;
}

/** Draw region numbers onto a canvas preview (work coords * scale). */
export function drawPbnNumbers(ctx, pattern, scale, rect = { x: 0, y: 0 }) {
  ctx.fillStyle = '#3b3b3b';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const r of pattern.regions) {
    if (r.color === EMPTY) continue;
    const size = Math.max(7, Math.min(16, r.r * scale * 0.9));
    ctx.font = `500 ${size}px Helvetica, Arial, sans-serif`;
    ctx.fillText(String(r.color + 1), (r.x - rect.x) * scale, (r.y - rect.y) * scale);
  }
}
