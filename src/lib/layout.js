// Page planning (no jsPDF dependency, so the UI can use it cheaply).
const ceil10 = (n) => Math.ceil(n / 10) * 10;

export const GRID_SIZES = { small: 60, medium: 100, large: 150 };
export const CUSTOM_MIN = 40;
export const CUSTOM_MAX = 250;

/** Longest side of the grid in stitches/drills for the current settings. */
export function baseSize(settings) {
  if (settings.size === 'custom') {
    return Math.max(CUSTOM_MIN, Math.min(CUSTOM_MAX, Math.round(settings.customSize || 120)));
  }
  return GRID_SIZES[settings.size] || 60;
}

/** Cells per printed page: standard or large print (bigger squares). */
function pageLimits(large) {
  return large ? { cols: 30, rows: 40, single: [30, 40] } : { cols: 50, rows: 60, single: [60, 80] };
}

/** Split the grid into page sections. */
export function planGridPages(w, h, large = false) {
  const L = pageLimits(large);
  if (w <= L.single[0] && h <= L.single[1]) return { nx: 1, ny: 1, sections: [{ c0: 0, c1: w, r0: 0, r1: h, ix: 0, iy: 0 }] };
  const nx = Math.ceil(w / L.cols), ny = Math.ceil(h / L.rows);
  const cw = ceil10(Math.ceil(w / nx)), ch = ceil10(Math.ceil(h / ny));
  const sections = [];
  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      const c0 = ix * cw, r0 = iy * ch;
      if (c0 >= w || r0 >= h) continue;
      sections.push({ c0, c1: Math.min(w, c0 + cw), r0, r1: Math.min(h, r0 + ch), ix, iy });
    }
  }
  return { nx: Math.ceil(w / cw), ny: Math.ceil(h / ch), sections };
}

/** Sheets per side for paint by numbers (small 1, medium 2, large 3, custom by size). */
export function pbnSheets(settings) {
  const fixed = { small: 1, medium: 2, large: 3 }[settings.size];
  const n = fixed || Math.max(1, Math.min(4, Math.round(baseSize(settings) / 50)));
  return settings.largePrint ? Math.min(5, n + 1) : n;
}

export function planPbnTiles(w, h, n) {
  const nx = w >= h ? n : Math.max(1, Math.round((n * w) / h));
  const ny = h > w ? n : Math.max(1, Math.round((n * h) / w));
  const tw = Math.ceil(w / nx), th = Math.ceil(h / ny);
  const ov = Math.round(Math.min(tw, th) * 0.04);
  const tiles = [];
  for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
    const x = ix * tw, y = iy * th;
    const ovR = ix < nx - 1 ? ov : 0, ovB = iy < ny - 1 ? ov : 0;
    tiles.push({ ix, iy, ovR, ovB, rect: { x, y, w: Math.min(w - x, tw + ovR), h: Math.min(h - y, th + ovB) } });
  }
  return { n: nx, ny, tiles };
}

export const hasGift = (gift) => !!gift && !!(gift.to?.trim() || gift.from?.trim() || gift.message?.trim());

/** Count pages before generating (shown in UI). */
export function estimatePages(pattern, settings, gift) {
  if (!pattern) return 0;
  const giftPage = hasGift(gift) ? 1 : 0;
  if (settings.type === 'pbn') {
    return giftPage + 1 + (pattern.palette.length > 16 ? 1 : 0) + planPbnTiles(pattern.width, pattern.height, pbnSheets(settings)).tiles.length;
  }
  const n = pattern.palette.length;
  const legendPages = n > 40 ? Math.ceil((n - 40) / 90) : 0;
  return giftPage + 1 + legendPages + planGridPages(pattern.width, pattern.height, settings.largePrint).sections.length;
}
