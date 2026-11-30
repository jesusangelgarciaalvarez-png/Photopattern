// "Vivid colors": the same restoration used for the catalog, in the browser.
// Per-channel levels (removes yellow/grey casts), light contrast and
// vibrance (dull pixels get more saturation than already-bright ones).
const cache = new WeakMap();

export function vivid(source) {
  if (cache.has(source)) return cache.get(source);
  const w = source.width, h = source.height;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  // histogram percentiles per channel (0.6% / 99.4%)
  const lo = [0, 0, 0], hi = [255, 255, 255];
  for (let ch = 0; ch < 3; ch++) {
    const hist = new Uint32Array(256);
    for (let i = ch; i < d.length; i += 4) hist[d[i]]++;
    const n = w * h, a = n * 0.006, b = n * 0.994;
    let acc = 0, l = 0, u = 255;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= a) { l = v; break; } }
    acc = 0;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= b) { u = v; break; } }
    lo[ch] = l; hi[ch] = Math.max(l + 1, u);
  }
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    // levels, blended 75/25 with the original to stay faithful
    r = 0.75 * ((r - lo[0]) * 255) / (hi[0] - lo[0]) + 0.25 * r;
    g = 0.75 * ((g - lo[1]) * 255) / (hi[1] - lo[1]) + 0.25 * g;
    b = 0.75 * ((b - lo[2]) * 255) / (hi[2] - lo[2]) + 0.25 * b;
    // contrast
    r = (r - 128) * 1.08 + 128; g = (g - 128) * 1.08 + 128; b = (b - 128) * 1.08 + 128;
    // vibrance
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const sat = max > 0 ? (max - min) / max : 0;
    const k = 0.32 * (1 - sat);
    const avg = (r + g + b) / 3;
    r += (r - avg) * k; g += (g - avg) * k; b += (b - avg) * k;
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  ctx.putImageData(img, 0, 0);
  if (source.__subject) c.__subject = source.__subject;
  cache.set(source, c);
  return c;
}
