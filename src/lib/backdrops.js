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


// ---- seasonal backdrops
function xmasPlaid(ctx, w, h) {
  ctx.fillStyle = '#B83A3A';
  ctx.fillRect(0, 0, w, h);
  const u = w / 8;
  ctx.fillStyle = 'rgba(30,70,45,0.45)';
  for (let x = 0; x < w; x += u * 2) ctx.fillRect(x, 0, u * 0.9, h);
  for (let y = 0; y < h; y += u * 2) ctx.fillRect(0, y, w, u * 0.9);
  ctx.fillStyle = 'rgba(255,235,200,0.25)';
  for (let x = u * 0.45; x < w; x += u * 2) ctx.fillRect(x, 0, u * 0.06, h);
  for (let y = u * 0.45; y < h; y += u * 2) ctx.fillRect(0, y, w, u * 0.06);
  // soft light center so the subject stands out
  const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.1, w / 2, h / 2, w * 0.75);
  g.addColorStop(0, 'rgba(255,240,225,0.35)');
  g.addColorStop(1, 'rgba(60,10,10,0.25)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const r = rng(31);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 40; i++) {
    const x = r() * w, y = r() * h, s = w * (0.004 + r() * 0.008);
    ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill();
  }
}

function papelPicadoBg(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#4C2A85');
  g.addColorStop(1, '#6A3FA0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const cols = ['#E64980', '#F76707', '#12B886', '#FAB005', '#228BE6', '#BE4BDB'];
  const n = 6, fw = w / n, fh = h * 0.16;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = Math.max(1, w / 300);
  ctx.beginPath(); ctx.moveTo(0, h * 0.02); ctx.quadraticCurveTo(w / 2, h * 0.06, w, h * 0.02); ctx.stroke();
  for (let i = 0; i < n; i++) {
    const x = i * fw + fw * 0.06, y = h * 0.03 + Math.sin(((i + 0.5) / n) * Math.PI) * h * 0.025;
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + fw * 0.88, y); ctx.lineTo(x + fw * 0.88, y + fh);
    for (let k = 4; k >= 0; k--) ctx.lineTo(x + (fw * 0.88 * k) / 5 + (k % 2 ? 0 : fw * 0.09), y + fh - (k % 2 ? 0 : fh * 0.1));
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(76,42,133,0.9)';
    ctx.beginPath(); ctx.arc(x + fw * 0.44, y + fh * 0.45, fw * 0.12, 0, Math.PI * 2); ctx.fill();
  }
  const r = rng(17);
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = r() > 0.4 ? '#F76707' : '#FAB005';
    ctx.beginPath();
    ctx.ellipse(r() * w, h * 0.3 + r() * h * 0.7, w * 0.012, w * 0.02, r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
}

function heartsBg(ctx, w, h) {
  solid('#F8C8D2', '#FDE8EC')(ctx, w, h);
  const r = rng(8);
  const heart = (x, y, s) => {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.3);
    ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
    ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
    ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
    ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
    ctx.fill();
  };
  for (let i = 0; i < 34; i++) {
    ctx.fillStyle = ['rgba(230,73,128,0.55)', 'rgba(250,82,82,0.45)', 'rgba(255,255,255,0.7)'][i % 3];
    heart(r() * w, r() * h, w * (0.03 + r() * 0.05));
  }
}

function autumnBg(ctx, w, h) {
  solid('#E8B36B', '#F6D7A7')(ctx, w, h);
  const r = rng(12);
  const cols = ['#C2410C', '#D97706', '#B45309', '#9A3412', '#EAB308'];
  for (let i = 0; i < 40; i++) {
    const x = r() * w, y = r() * h, s = w * (0.025 + r() * 0.035);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r() * Math.PI * 2);
    ctx.fillStyle = cols[i % cols.length];
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * 0.8, -s * 0.2, 0, s); ctx.quadraticCurveTo(-s * 0.8, -s * 0.2, 0, -s);
    ctx.fill();
    ctx.restore();
  }
}

// --- Scenes: put the subject in a place (our own illustrations or the
// customer's own photo). Images load lazily; the photo never leaves the device.
const SCENE_SRC = {
  fireplace: '/designs/fireplace-christmas-cat.jpg',
  xmasTree: '/designs/christmas-tree-train.jpg',
  village: '/designs/snowy-christmas-village.jpg',
  door: '/designs/christmas-wreath-door.jpg',
  mountain: '/designs/mountain-cabin-river.jpg',
  meadow: '/designs/monet-poppy-field.jpg',
  sea: '/designs/monet-pourville.jpg',
};
const sceneImg = new Map(); // id -> HTMLImageElement | ImageBitmap | canvas (loaded)
const scenePromise = new Map();
let customVersion = 0;

export const isScene = (id) => id === 'custom' || id in SCENE_SRC || /^s-/.test(id || '');
export const sceneLoaded = (id) => sceneImg.has(id);

export function loadScene(id) {
  if (sceneImg.has(id)) return Promise.resolve(true);
  if (!(id in SCENE_SRC)) return Promise.resolve(false);
  if (!scenePromise.has(id)) {
    scenePromise.set(id, new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous'; // remote scenes (R2) need CORS for canvas use
      img.onload = () => { sceneImg.set(id, img); resolve(true); };
      img.onerror = () => { scenePromise.delete(id); resolve(false); };
      img.src = SCENE_SRC[id];
    }));
  }
  return scenePromise.get(id);
}
export const loadAllScenes = () => Promise.all(Object.keys(BUILTIN_SCENES).map(loadScene));
const BUILTIN_SCENES = { ...SCENE_SRC };

/** Register remote scenes (Gemini catalog) so they render like the built-in ones. */
export function registerScenes(list) {
  for (const sc of list) {
    if (SCENE_SRC[sc.id]) continue;
    SCENE_SRC[sc.id] = sc.src;
    BACKDROPS[sc.id] = { id: sc.id, render: drawScene(sc.id), scene: true };
  }
}

/** Use the customer's own photo as the scene (kept in memory + autosave only). */
export async function setCustomScene(blob) {
  const bmp = await createImageBitmap(blob);
  const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  sceneImg.set('custom', c);
  customVersion++;
  return c;
}

function drawScene(id) {
  return (ctx, w, h) => {
    const img = sceneImg.get(id);
    if (!img) { solid('#F1E6CF', '#F9F3E6')(ctx, w, h); return; }
    const iw = img.width, ih = img.height;
    const k = Math.max(w / iw, h / ih); // cover
    const dw = iw * k, dh = ih * k;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  };
}

export const BACKDROP_GROUPS = [
  {
    id: 'scenes',
    items: [...Object.keys(SCENE_SRC), 'custom'].map((id) => ({ id, render: drawScene(id), scene: true })),
  },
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
  {
    id: 'seasonal',
    items: [
      { id: 'xmas', render: xmasPlaid },
      { id: 'muertos', render: papelPicadoBg },
      { id: 'hearts', render: heartsBg },
      { id: 'autumn', render: autumnBg },
    ],
  },
];

export const BACKDROPS = Object.fromEntries(BACKDROP_GROUPS.flatMap((g) => g.items.map((i) => [i.id, i])));

const cache = new Map();
export function renderBackdrop(id, w, h, blur = 0) {
  const ready = !isScene(id) || sceneImg.has(id);
  const k = `${id}|${w}|${h}|${blur}|${id === 'custom' ? customVersion : ''}`;
  let base = ready ? cache.get(k) : null;
  if (!base) {
    base = document.createElement('canvas');
    base.width = w; base.height = h;
    const b = isScene(id) ? blur * Math.max(w, h) * 0.008 : 0;
    const ctx = base.getContext('2d');
    if (b > 0.2) {
      // Soft background blur (depth of field) so the subject stands out.
      const tmp = document.createElement('canvas');
      tmp.width = w; tmp.height = h;
      (BACKDROPS[id] || BACKDROPS.cream).render(tmp.getContext('2d'), w, h);
      ctx.filter = `blur(${b.toFixed(1)}px)`;
      ctx.drawImage(tmp, -b * 2, -b * 2, w + b * 4, h + b * 4);
      ctx.filter = 'none';
    } else {
      (BACKDROPS[id] || BACKDROPS.cream).render(ctx, w, h);
    }
    if (!ready) return base;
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
export function composite(cutout, backdropId, { scale = 1, offX = 0, offY = 0, blur = 0.35 } = {}) {
  const w = cutout.width, h = cutout.height;
  const scene = isScene(backdropId);
  const c = renderBackdrop(backdropId, w, h, scene ? blur : 0);
  const ctx = c.getContext('2d');
  const sw = w * scale, sh = h * scale;
  const x = (w - sw) / 2 + offX * w, y = (h - sh) / 2 + offY * h;
  if (scene) {
    // Soft contact shadow so the subject sits in the scene instead of floating.
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = Math.max(w, h) * 0.025;
    ctx.shadowOffsetY = Math.max(w, h) * 0.008;
    ctx.drawImage(cutout, x, y, sw, sh);
    ctx.restore();
  }
  ctx.drawImage(cutout, x, y, sw, sh);
  // Subject layer (alpha) for "importance" weighting of colors.
  const subj = document.createElement('canvas');
  subj.width = w; subj.height = h;
  subj.getContext('2d').drawImage(cutout, x, y, sw, sh);
  c.__subject = subj;
  return c;
}
