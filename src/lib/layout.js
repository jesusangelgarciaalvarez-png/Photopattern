// Page planning (no jsPDF dependency, so the UI can use it cheaply).
const MAX_COLS = 50;
const MAX_ROWS = 60;
const ceil10 = (n) => Math.ceil(n / 10) * 10;

/** Split the grid into page sections. */
export function planGridPages(w, h) {
  if (w <= 60 && h <= 80) return { nx: 1, ny: 1, sections: [{ c0: 0, c1: w, r0: 0, r1: h, ix: 0, iy: 0 }] };
  const nx = Math.ceil(w / MAX_COLS), ny = Math.ceil(h / MAX_ROWS);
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

export const PBN_PAGES = { small: 1, medium: 2, large: 3 };

export function planPbnTiles(w, h, size) {
  const n = PBN_PAGES[size] || 1;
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

/** Count pages before generating (shown in UI). */
export function estimatePages(pattern, type, size) {
  if (!pattern) return 0;
  if (type === 'pbn') return 1 + (pattern.palette.length > 16 ? 1 : 0) + planPbnTiles(pattern.width, pattern.height, size).tiles.length;
  const legendPages = pattern.palette.length > 40 ? 1 : 0;
  return 1 + legendPages + planGridPages(pattern.width, pattern.height).sections.length;
}

