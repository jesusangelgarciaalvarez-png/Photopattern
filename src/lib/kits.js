// Physical kits made and shipped by our print partner (PrintKK) from the
// customer's own image. One size per kit type so quality is always the same.
// Off unless VITE_KITS_ENABLED=true (or demo mode, for local testing).
// Prices must match functions/api/kit-checkout.js.
import { isDemoMode } from './payment.js';

export const KITS_ENABLED = import.meta.env.VITE_KITS_ENABLED === 'true';
export const kitsVisible = () => KITS_ENABLED || isDemoMode();

export const KITS = {
  // ratio = short side / long side of the canvas; px = print file (portrait).
  diamond: { ratio: 3 / 4, px: [1771, 2362], cm: '30 × 40 cm', inch: '12 × 16 in', countries: ['MX', 'CA', 'US'] },
  pbn: { ratio: 4 / 5, px: [2362, 2952], box: [1387, 826], cm: '40 × 50 cm', inch: '16 × 20 in', countries: ['CA', 'US'] },
};

// [currency, amount in cents] – shipping and import taxes included.
export const KIT_PRICES = {
  diamond: { MX: ['MXN', 39900], CA: ['CAD', 2999], US: ['USD', 2199] },
  pbn: { CA: ['CAD', 3499], US: ['USD', 2499] },
};

/** Smallest side (px) the cropped photo must have for a good kit. */
export const KIT_MIN_SIDE = 600;

const LOCALE = { en: 'en', es: 'es-MX', fr: 'fr-CA' };
export function kitPrice(kit, country, lang = 'en') {
  const p = KIT_PRICES[kit]?.[country];
  if (!p) return '';
  const [cur, cents] = p;
  try {
    const s = new Intl.NumberFormat(LOCALE[lang] || 'en', { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
    return `${s} ${cur}`;
  } catch {
    return `${(cents / 100).toFixed(2)} ${cur}`;
  }
}

/** Visitor's likely country among MX / CA / US (browser region, then language). */
export function guessCountry(lang, locales = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || []) {
  for (const l of locales) {
    const r = String(l).split('-')[1]?.toUpperCase();
    if (r === 'MX' || r === 'CA' || r === 'US') return r;
  }
  return { es: 'MX', fr: 'CA' }[lang] || 'US';
}

function toBlob(canvas) {
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/jpeg', 0.92));
}

/** Largest centered window of the source with the kit's shape. */
export function kitCrop(source, kit) {
  const { ratio } = KITS[kit];
  const w = source.width, h = source.height;
  const horizontal = w > h;
  const r = horizontal ? 1 / ratio : ratio; // target width / height
  let cw = w, ch = Math.round(w / r);
  if (ch > h) { ch = h; cw = Math.round(h * r); }
  return { sx: Math.round((w - cw) / 2), sy: Math.round((h - ch) / 2), cw, ch, horizontal, lowRes: Math.min(cw, ch) < KIT_MIN_SIDE };
}

/**
 * Files for the print partner, at the exact pixels it recommends:
 *  - print: the canvas image. Diamond kits are always printed portrait, so a
 *    horizontal picture is turned 90° (the owner uploads it as is). Paint by
 *    numbers has its own horizontal product, so the image keeps its shape.
 *  - box: (paint by numbers) landscape picture for the box lid.
 *  - preview: small data URL of what will be printed, for the customer.
 */
export async function prepareKitImages(source, kit) {
  const k = KITS[kit];
  const c = kitCrop(source, kit);
  const [pw, ph] = k.px;
  const rotate = kit === 'diamond' && c.horizontal;
  const outW = c.horizontal && !rotate ? ph : pw;
  const outH = c.horizontal && !rotate ? pw : ph;
  const print = document.createElement('canvas');
  print.width = outW; print.height = outH;
  const ctx = print.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, outW, outH);
  if (rotate) {
    ctx.translate(outW, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(source, c.sx, c.sy, c.cw, c.ch, 0, 0, outH, outW);
  } else {
    ctx.drawImage(source, c.sx, c.sy, c.cw, c.ch, 0, 0, outW, outH);
  }

  // Preview keeps the picture's real orientation.
  const prev = document.createElement('canvas');
  const ps = 360 / Math.max(c.cw, c.ch);
  prev.width = Math.round(c.cw * ps); prev.height = Math.round(c.ch * ps);
  const pctx = prev.getContext('2d');
  pctx.imageSmoothingQuality = 'high';
  pctx.drawImage(source, c.sx, c.sy, c.cw, c.ch, 0, 0, prev.width, prev.height);

  const out = { print: await toBlob(print), preview: prev.toDataURL('image/jpeg', 0.85), orient: c.horizontal ? 'h' : 'v', lowRes: c.lowRes };
  if (k.box) {
    const [bw, bh] = k.box;
    const box = document.createElement('canvas');
    box.width = bw; box.height = bh;
    const bctx = box.getContext('2d');
    bctx.imageSmoothingQuality = 'high';
    // Widest band of the printed picture with the lid's shape, a bit above center (faces).
    let w = c.cw, h = Math.round(c.cw * bh / bw);
    if (h > c.ch) { h = c.ch; w = Math.round(c.ch * bw / bh); }
    const x = c.sx + Math.round((c.cw - w) / 2);
    const y = c.sy + Math.round(Math.max(0, Math.min(c.ch - h, c.ch * 0.38 - h / 2)));
    bctx.drawImage(source, x, y, w, h, 0, 0, bw, bh);
    out.box = await toBlob(box);
  }
  return out;
}

/** Sends the files and opens Stripe. Returns 'demo' in demo mode. */
export async function startKitCheckout({ kit, country, lang, files }) {
  if (!KITS_ENABLED) return 'demo';
  const fd = new FormData();
  fd.append('kit', kit);
  fd.append('country', country);
  fd.append('lang', lang);
  fd.append('orient', files.orient);
  fd.append('print', files.print, 'print.jpg');
  if (files.box) fd.append('box', files.box, 'box.jpg');
  const res = await fetch('/api/kit-checkout', { method: 'POST', body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) throw new Error(data.error || 'kit_checkout');
  window.location.assign(data.url);
  return 'redirect';
}
