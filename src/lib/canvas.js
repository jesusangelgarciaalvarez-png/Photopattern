// A 2D canvas that also works inside a Web Worker (OffscreenCanvas), so the
// pattern engine can run off the main thread and the page stays responsive.
export function makeCanvas(w, h) {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  return new OffscreenCanvas(w, h);
}
