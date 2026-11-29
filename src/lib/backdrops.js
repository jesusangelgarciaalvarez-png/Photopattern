// Procedural backdrop catalog (pure Canvas, no image downloads).
// Textures are kept soft/low-contrast on purpose: busy textures turn into
// "confetti" stitches once the image is quantized.
import { rng } from './quantize.js';

const solid = (base, light) => (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h / 2, Math.hypot(w, h) * 0.6);
  g.addColorStop(0, light);
  g.addColorStop(1, base);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
};

/**
 * Draw on a tiny canvas and upscale it (cross-browser blur; Safari lacks
 * ctx.filter). `factor` = downscale factor.
 */
function soft(ctx, w, h, factor, draw) {
  const W = Math.max(8, Math.round(w / factor)), H = Math.max(8, Math.round(h / factor));
  const small = document.createElement('canvas');
  small.width = W; small.height = H;
  draw(small.getContext('2d'), W, H);
  const mid = document.createElement('canvas');
  mid.width = W * 4; mid.height = H * 4;
  const m = mid.getContext('2d');
  m.imageSmoothingQuality = 'high';
  m.drawImage(small, 0, 0, mid.width, mid.height);
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(mid, 0, 0, w, h);
  ctx.restore();
}

function linen(ctx, w, h) {
  ctx.fillStyle = '#E9DFCC';
  ctx.fillRect(0, 0, w, h);
  const r = rng(11);
  const s = Math.max(1, w / 400);
  for (let y = 0; y < h; y += 2 * s) {
    ctx.fillStyle = `rgba(120,95,60,${0.03 + r() * 0.05})`;
    ctx.fillRect(0, y, w, s);
  }
  for (let x = 0; x < w; x += 2 * s) {
    ctx.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.06})`;
    ctx.fillRect(x, 0, s, h);
  }
}

function watercolor(ctx, w, h) {
  ctx.fillStyle = '#F7F1EA';
  ctx.fillRect(0, 0, w, h);
  const r = rng(5);
  const cols = ['#F4C7C3', '#C9DDF2', '#D7E8CF', '#F6E2B8', '#E3D3EE'];
  soft(ctx, w, h, 14, (c, W, H) => {
    for (let i = 0; i < 9; i++) {
      c.globalAlpha = 0.55;
      c.fillStyle = cols[i % cols.length];
      c.beginPath();
      c.ellipse(r() * W, r() * H, W * (0.18 + r() * 0.2), H * (0.14 + r() * 0.2), r() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
  });
}

function canvasTex(ctx, w, h) {
  ctx.fillStyle = '#E6D5B8';
  ctx.fillRect(0, 0, w, h);
  const r = rng(3);
  const s = Math.max(2, Math.round(w / 220));
  for (let y = 0; y < h; y += s) {
    for (let x = 0; x < w; x += s) {
      const v = ((x / s + y / s) % 2 ? 1 : -1) * 0.035 + (r() - 0.5) * 0.03;
      ctx.fillStyle = v > 0 ? `rgba(255,250,240,${v})` : `rgba(110,80,40,${-v})`;
      ctx.fillRect(x, y, s, s);
    }
  }
  const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.8);
  g.addColorStop(0, 'rgba(255,240,215,0.25)');
  g.addColorStop(1, 'rgba(150,110,60,0.18)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function pastelGradient(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#FBD3C4');
  g.addColorStop(0.5, '#E6D5F2');
  g.addColorStop(1, '#C8E3F4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function bokehForest(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#9DB98A');
  g.addColorStop(1, '#5E7F55');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const r = rng(21);
  soft(ctx, w, h, 5, (c, W, H) => {
    for (let i = 0; i < 26; i++) {
      const rad = W * (0.03 + r() * 0.07);
      c.globalAlpha = 0.18 + r() * 0.25;
      c.fillStyle = r() > 0.4 ? '#F4F1C9' : '#D9EBC0';
      c.beginPath();
      c.arc(r() * W, r() * H * 0.85, rad, 0, Math.PI * 2);
      c.fill();
    }
  });
}

function floralHalo(ctx, w, h) {
  solid('#F2E8DA', '#FBF6EE')(ctx, w, h);
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.44;
  const n = 14;
  const leaf = '#A9BF98', petal = ['#EFB7B0', '#F3D19A', '#C9B6E0'];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * (h / w > 1 ? 1.12 : 1);
    // leaves
    ctx.fillStyle = leaf;
    for (const da of [-0.5, 0.5]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a + Math.PI / 2 + da);
      ctx.beginPath();
      ctx.ellipse(0, -w * 0.03, w * 0.012, w * 0.03, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (i % 2 === 0) {
      ctx.fillStyle = petal[(i / 2) % petal.length];
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(pa) * w * 0.016, y + Math.sin(pa) * w * 0.016, w * 0.014, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#E7B65B';
      ctx.beginPath();
      ctx.arc(x, y, w * 0.009, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function vignette(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.hypot(w, h) * 0.55);
  g.addColorStop(0, '#F6EEDF');
  g.addColorStop(1, '#B9A88C');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const m = Math.min(w, h) * 0.035;
  ctx.strokeStyle = '#7E6A4E';
  ctx.lineWidth = Math.max(2, m * 0.35);
  ctx.strokeRect(m, m, w - 2 * m, h - 2 * m);
}

export const BACKDROP_GROUPS = [
  {
    id: 'solid',
    items: [
      { id: 'cream', render: solid('#F1E6CF', '#F9F3E6') },
      { id: 'sky', render: solid('#B6D6EE', '#D6E8F6') },
      { id: 'sage', render: solid('#BACBA9', '#D5E0C9') },
      { id: 'terracotta', render: solid('#DFA184', '#ECC0A9') },
      { id: 'gray', render: solid('#C8C0B6', '#DDD7CF') },
    ],
  },
  {
    id: 'texture',
    items: [
      { id: 'linen', render: linen },
      { id: 'watercolor', render: watercolor },
      { id: 'canvas', render: canvasTex },
      { id: 'gradient', render: pastelGradient },
    ],
  },
  {
    id: 'minimal',
    items: [
      { id: 'bokeh', render: bokehForest },
      { id: 'floral', render: floralHalo },
      { id: 'vignette', render: vignette },
    ],
  },
];

export const BACKDROPS = Object.fromEntries(BACKDROP_GROUPS.flatMap((g) => g.items.map((i) => [i.id, i])));

const cache = new Map();
export function renderBackdrop(id, w, h) {
  const k = `${id}|${w}|${h}`;
  let base = cache.get(k);
  if (!base) {
    base = document.createElement('canvas');
    base.width = w; base.height = h;
    (BACKDROPS[id] || BACKDROPS.cream).render(base.getContext('2d'), w, h);
    if (cache.size > 30) cache.clear();
    cache.set(k, base);
  }
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(base, 0, 0);
  return c;
}

/**
 * Composite subject cutout over a backdrop.
 * scale: 0.5..1.5, offX/offY: -0.5..0.5 (fraction of width/height).
 */
export function composite(cutout, backdropId, { scale = 1, offX = 0, offY = 0 } = {}) {
  const w = cutout.width, h = cutout.height;
  const c = renderBackdrop(backdropId, w, h);
  const ctx = c.getContext('2d');
  const sw = w * scale, sh = h * scale;
  ctx.drawImage(cutout, (w - sw) / 2 + offX * w, (h - sh) / 2 + offY * h, sw, sh);
  return c;
}
