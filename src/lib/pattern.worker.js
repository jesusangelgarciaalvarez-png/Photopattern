// Builds the base pattern off the main thread (heavy k-means / regions), so
// taps and the spinner keep working on phones while it computes.
import { buildGridPattern } from './quantize.js';
import { buildPbn } from './pbn.js';
import { vivid } from './enhance.js';

function toCanvas(bitmap) {
  const c = new OffscreenCanvas(bitmap.width, bitmap.height);
  c.getContext('2d').drawImage(bitmap, 0, 0);
  bitmap.close?.();
  return c;
}

self.onmessage = (e) => {
  const { id, image, subject, type, w, h, colors, shape, ease, vivid: v } = e.data;
  try {
    const source = toCanvas(image);
    if (subject) source.__subject = toCanvas(subject);
    const src = v ? vivid(source) : source;
    const pattern = type === 'pbn'
      ? buildPbn(src, w, h, colors, shape, ease)
      : buildGridPattern(src, w, h, colors, shape, ease);
    self.postMessage({ id, pattern });
  } catch (err) {
    self.postMessage({ id, error: String(err?.message || err) });
  }
};
