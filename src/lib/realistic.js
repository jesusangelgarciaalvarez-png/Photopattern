// "How it will look" renderer: simulates the finished piece –
// cross stitches on Aida fabric, shiny diamond drills, or a painted canvas.
import { EMPTY } from './quantize.js';
import { rgbToHex, tint } from './color.js';
import { renderPbnOutline } from './render.js';

const shade = ([r, g, b], t) => [Math.round(r * (1 - t)), Math.round(g * (1 - t)), Math.round(b * (1 - t))];
const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

function stitchSprite(rgb, s) {
  // A stitched area reads as solid color from a normal viewing distance, so
  // the cell is filled with the thread color and the X adds only texture.
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = css(shade(rgb, 0.04));
  g.fillRect(0, 0, s, s);
  if (s < 6) return c;
  g.lineCap = 'round';
  const p = s * 0.12, w = s * 0.3;
  const leg = (x1, y1, x2, y2, col, lw) => {
    g.strokeStyle = col; g.lineWidth = lw;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  };
  leg(p, p, s - p, s - p, css(shade(rgb, 0.14), 0.7), w);
  leg(s - p, p, p, s - p, css(tint(rgb, 0.14), 0.75), w);
  leg(s - p * 1.4, p * 1.4, p * 1.4, s - p * 1.4, css(tint(rgb, 0.32), 0.45), w * 0.3);
  return c;
}

function drillSprite(rgb, s, round) {
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const i = s * 0.035;
  const grad = g.createRadialGradient(s * 0.38, s * 0.35, s * 0.05, s / 2, s / 2, s * 0.62);
  grad.addColorStop(0, css(tint(rgb, 0.45)));
  grad.addColorStop(0.55, css(rgb));
  grad.addColorStop(1, css(shade(rgb, 0.3)));
  g.fillStyle = grad;
  g.beginPath();
  if (round) g.arc(s / 2, s / 2, s / 2 - i, 0, Math.PI * 2);
  else g.roundRect ? g.roundRect(i, i, s - 2 * i, s - 2 * i, s * 0.12) : g.rect(i, i, s - 2 * i, s - 2 * i);
  g.fill();
  // facets
  g.strokeStyle = css(tint(rgb, 0.5), 0.35);
  g.lineWidth = Math.max(0.6, s * 0.04);
  g.beginPath();
  g.moveTo(s * 0.3, s * 0.3); g.lineTo(s * 0.7, s * 0.7);
  g.moveTo(s * 0.7, s * 0.3); g.lineTo(s * 0.3, s * 0.7);
  g.stroke();
  // highlight
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.beginPath(); g.arc(s * 0.33, s * 0.3, s * 0.08, 0, Math.PI * 2); g.fill();
  return c;
}

/** One Aida cell (s×s): fabric, the 4 corner holes and the light weave line. */
function aidaTile(g, s) {
  g.fillStyle = '#F2ECE1';
  g.fillRect(0, 0, s, s);
  if (s < 5) return;
  g.fillStyle = 'rgba(150,130,100,0.28)';
  const r = Math.max(0.6, s * 0.09);
  for (const [x, y] of [[0, 0], [s, 0], [0, s], [s, s]]) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(0, s / 2 - s * 0.08, s, s * 0.16);
}

function canvasTexture(ctx, w, h) {
  const step = Math.max(2, Math.round(w / 300));
  ctx.save();
  for (let y = 0; y < h; y += step) {
    ctx.fillStyle = `rgba(255,255,255,${(y / step) % 2 ? 0.06 : 0})`;
    ctx.fillRect(0, y, w, step / 2);
  }
  for (let x = 0; x < w; x += step) {
    ctx.fillStyle = `rgba(0,0,0,${(x / step) % 2 ? 0.04 : 0})`;
    ctx.fillRect(x, 0, step / 2, h);
  }
  ctx.restore();
}

/**
 * @param pattern generated pattern
 * @param type 'cross' | 'diamond' | 'pbn'
 * @param cell pixels per cell (grid) or per work pixel (pbn)
 */
export function renderRealistic(pattern, type, cell, { drill = 'square' } = {}) {
  const { width: W, height: H, indices, palette } = pattern;
  if (type === 'pbn') {
    const img = renderPbnOutline(pattern, { x: 0, y: 0, w: W, h: H }, cell, { fill: true, fillAlpha: 1, line: [205, 200, 192] });
    const ctx = img.getContext('2d');
    canvasTexture(ctx, img.width, img.height);
    return img;
  }
  const s = Math.max(3, Math.round(cell));
  // Every cell is one of a few identical s×s blocks (fabric + stitch of one
  // color, or empty fabric). Build those blocks once and copy their pixels
  // into a single image: tens of thousands of canvas draw calls become one
  // putImageData, which matters a lot on phones.
  const tile = document.createElement('canvas');
  tile.width = tile.height = s;
  const tg = tile.getContext('2d', { willReadFrequently: true });
  if (type === 'cross') aidaTile(tg, s);
  else { tg.fillStyle = '#6b6560'; tg.fillRect(0, 0, s, s); }
  const base = tg.getImageData(0, 0, s, s);
  const block = (sprite, fill) => {
    tg.putImageData(base, 0, 0);
    if (fill) { tg.fillStyle = fill; tg.fillRect(0, 0, s, s); }
    if (sprite) tg.drawImage(sprite, 0, 0);
    return new Uint32Array(tg.getImageData(0, 0, s, s).data.buffer.slice(0));
  };
  const blocks = palette.map((p) => block(type === 'cross' ? stitchSprite(p.rgb, s) : drillSprite(p.rgb, s, drill === 'round')));
  const empty = type === 'diamond' ? block(null, '#F4F1EC') : block(null);
  const c = document.createElement('canvas');
  const PW = W * s, PH = H * s;
  c.width = PW; c.height = PH;
  const ctx = c.getContext('2d');
  const out = ctx.createImageData(PW, PH);
  const o32 = new Uint32Array(out.data.buffer);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const v = indices[y * W + x];
      const b = v === EMPTY ? empty : blocks[v];
      let dst = y * s * PW + x * s;
      for (let r = 0; r < s; r++, dst += PW) o32.set(b.subarray(r * s, r * s + s), dst);
    }
  }
  ctx.putImageData(out, 0, 0);
  return c;
}

/** Shareable PNG: realistic render + brand strip. Returns a Blob. */
export async function shareImage(pattern, type, opts = {}) {
  const maxSide = 1080;
  const cell = type === 'pbn' ? Math.max(1, maxSide / Math.max(pattern.width, pattern.height)) : Math.max(4, Math.floor(maxSide / Math.max(pattern.width, pattern.height)));
  const art = renderRealistic(pattern, type, cell, opts);
  const pad = Math.round(art.width * 0.05);
  const strip = Math.round(art.width * 0.09);
  const out = document.createElement('canvas');
  out.width = art.width + pad * 2;
  out.height = art.height + pad * 2 + strip;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#FBF7F1';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(art, pad, pad);
  ctx.fillStyle = '#C4543C';
  ctx.font = `700 ${Math.round(strip * 0.36)}px Helvetica, Arial, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillText('PhotoPattern', pad, art.height + pad + strip * 0.55);
  ctx.fillStyle = '#5F6670';
  ctx.textAlign = 'right';
  ctx.font = `500 ${Math.round(strip * 0.26)}px Helvetica, Arial, sans-serif`;
  ctx.fillText(opts.caption || 'photopattern.org', out.width - pad, art.height + pad + strip * 0.55);
  void rgbToHex;
  return new Promise((res) => out.toBlob(res, 'image/png'));
}
