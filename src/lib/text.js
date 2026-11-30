// Personal message stitched/painted into the pattern ("Merry Christmas,
// The Garcias 2026"). The text is rasterised to the pattern grid, so it is
// part of the chart, the PDF, the materials list and the realistic preview.
import { DMC, EMPTY, finalize } from './quantize.js';
import { withRegions } from './pbn.js';
import { colorKey } from './edits.js';

export const MESSAGE_MAX = 60;
/** Smallest font size, in stitches, whose capitals (~7 rows) stitch legibly. */
export const MIN_FONT_CELLS = 10;

/** Text colors offered to the user (real DMC threads). */
export const TEXT_COLORS = ['310', '321', '699', '783', '823', 'B5200'];
export const TEXT_POSITIONS = ['bottom', 'top', 'over'];
export const TEXT_STYLES = ['serif', 'sans', 'script'];

const FONTS = {
  serif: (px) => `700 ${px}px Georgia, "Times New Roman", serif`,
  sans: (px) => `800 ${px}px "Arial Black", Arial, Helvetica, sans-serif`,
  script: (px) => `italic 700 ${px}px "Brush Script MT", "Segoe Script", "Snell Roundhand", cursive`,
};

export const defaultMessage = { text: '', pos: 'bottom', color: '321', style: 'serif' };

export function hasMessage(m) {
  return !!m && typeof m.text === 'string' && m.text.trim().length > 0;
}

const dmc = (code) => DMC.find((d) => d.code === code) || DMC.find((d) => d.code === '310');

/** Split into at most 2 lines (user line breaks first, else balanced by words). */
function lines(text) {
  const clean = text.replace(/\r/g, '').slice(0, MESSAGE_MAX).trim();
  const manual = clean.split('\n').map((s) => s.trim()).filter(Boolean);
  if (manual.length > 1) return manual.slice(0, 2);
  const words = clean.split(/\s+/);
  if (clean.length <= 18 || words.length < 2) return [clean];
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
    const d = Math.abs(a.length - b.length);
    if (!best || d < best.d) best = { d, l: [a, b] };
  }
  return best.l;
}

/**
 * Rasterise text lines to a cell mask of width `w`.
 * @returns {{mask: Uint8Array, w: number, h: number}}
 */
export function textMask(text, w, style, cellsPerLine) {
  const ls = lines(text);
  const S = 8; // supersampling per cell
  const font = FONTS[style] || FONTS.serif;
  const measure = document.createElement('canvas').getContext('2d');
  // Font size so the widest line fits ~92% of the width, capped by line height.
  const probe = 100;
  measure.font = font(probe);
  const widest = Math.max(...ls.map((l) => measure.measureText(l).width)) || 1;
  const capPx = cellsPerLine * S; // letter height budget in supersampled px
  const px = Math.max(6, Math.min((w * S * 0.92 * probe) / widest, capPx / 0.95));
  const lineH = Math.ceil((px * 1.12) / S); // cells per line
  const h = lineH * ls.length;
  const c = document.createElement('canvas');
  c.width = w * S; c.height = h * S;
  const g = c.getContext('2d');
  g.font = font(px);
  g.fillStyle = '#000';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  ls.forEach((l, i) => g.fillText(l, (w * S) / 2, (i + 0.55) * lineH * S));
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let a = 0;
      for (let yy = 0; yy < S; yy++) {
        const row = ((y * S + yy) * c.width + x * S) * 4 + 3;
        for (let xx = 0; xx < S; xx++) a += data[row + xx * 4];
      }
      if (a / (S * S * 255) > 0.38) mask[y * w + x] = 1;
    }
  }
  // Trim empty rows top/bottom, keep 1 row of air.
  let top = 0, bot = h - 1;
  const rowEmpty = (y) => { for (let x = 0; x < w; x++) if (mask[y * w + x]) return false; return true; };
  while (top < bot && rowEmpty(top)) top++;
  while (bot > top && rowEmpty(bot)) bot--;
  const th = bot - top + 1;
  const fontCells = px / S;
  const longest = Math.max(...ls.map((l) => l.length));
  return { mask: mask.slice(top * w, (bot + 1) * w), w, h: th, fontCells, longest, lines: ls.length };
}

function paletteIndex(palette, entry, type) {
  const key = type === 'pbn' ? colorKey({ rgb: entry.rgb }) : entry.code;
  let i = palette.findIndex((p) => colorKey(p) === key);
  if (i < 0) {
    palette.push(type === 'pbn' ? { rgb: entry.rgb, lab: entry.lab } : { code: entry.code, name: entry.name, rgb: entry.rgb, lab: entry.lab });
    i = palette.length - 1;
  }
  return i;
}

/**
 * Add the personal message to a finished pattern.
 * pos 'top' | 'bottom': a band added above/below the picture (fabric left
 * unstitched for cross-stitch; white for diamonds and paint by numbers).
 * pos 'over': written over the lower part of the picture with a halo.
 */
export function addMessage(pattern, type, message) {
  if (!pattern || !hasMessage(message)) return pattern;
  const { width: w, height: h } = pattern;
  const unit = type === 'pbn' ? 4 : 1; // pbn grids are 4x finer
  const cellsPerLine = Math.max(11 * unit, Math.round(w * 0.085));
  const tm = textMask(message.text, w, message.style, cellsPerLine);
  const palette = pattern.palette.map((p) => ({ ...p }));
  const ink = paletteIndex(palette, dmc(message.color), type);
  const lightInk = ['B5200', '783'].includes(message.color);
  const pos = TEXT_POSITIONS.includes(message.pos) ? message.pos : 'bottom';

  let W = w, H = h, indices;
  if (pos === 'over') {
    indices = new Uint16Array(pattern.indices);
    const halo = paletteIndex(palette, dmc(lightInk ? '310' : 'B5200'), type);
    const y0 = Math.max(0, h - tm.h - Math.round(h * 0.06));
    const r = Math.max(1, Math.round(unit * 1.2));
    for (let y = 0; y < tm.h; y++) for (let x = 0; x < w; x++) {
      if (!tm.mask[y * w + x]) continue;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const X = x + dx, Y = y0 + y + dy;
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const i = Y * w + X;
        if (indices[i] !== EMPTY) indices[i] = halo;
      }
    }
    for (let y = 0; y < tm.h; y++) for (let x = 0; x < w; x++) {
      const Y = y0 + y;
      if (tm.mask[y * w + x] && Y < h) indices[Y * w + x] = ink;
    }
  } else {
    const gap = Math.max(2 * unit, Math.round(tm.h * 0.35));
    const bandH = tm.h + gap * 2;
    H = h + bandH;
    indices = new Uint16Array(W * H).fill(EMPTY);
    const imgY = pos === 'top' ? bandH : 0;
    indices.set(pattern.indices, imgY * W);
    const bandY = pos === 'top' ? 0 : h;
    const bg = type === 'cross' ? EMPTY : paletteIndex(palette, dmc(lightInk ? '310' : 'B5200'), type);
    for (let y = 0; y < bandH; y++) {
      for (let x = 0; x < W; x++) {
        const ty = y - gap;
        const on = ty >= 0 && ty < tm.h && tm.mask[ty * W + x];
        indices[(bandY + y) * W + x] = on ? ink : bg;
      }
    }
  }
  const fin = finalize(indices, palette, W, H);
  // Legibility: letters below MIN_FONT_CELLS stitches are hard to stitch/paint.
  const size = tm.fontCells / unit;
  const fit = size >= MIN_FONT_CELLS
    ? { ok: true }
    : { ok: false, maxChars: Math.max(3, Math.floor((tm.longest * size) / MIN_FONT_CELLS) * tm.lines) };
  const out = { ...pattern, ...fin, message: true, messageFit: fit };
  return type === 'pbn' ? { ...out, ...withRegions(fin) } : out;
}
