// In-browser background removal. The library and its model are loaded lazily
// (only when the user asks for it). The model files are served from our own
// domain (/bg-model/, copied at build time) so the photo and the model never
// touch a third-party server. Swap this module to change the engine.

const MODEL_URL = import.meta.env.VITE_BG_MODEL_URL || '/bg-model/';

function pickModel() {
  // The "small" (quantized, ~44 MB) model is gentler on phones' memory.
  const mobile = typeof navigator !== 'undefined' && /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent);
  return mobile ? 'small' : 'medium';
}

/**
 * @param {Blob} blob image
 * @param {(fraction:number, phase:'download'|'process')=>void} onProgress
 * @returns {Promise<Blob>} PNG with transparent background
 */
export async function removeBackground(blob, onProgress = () => {}) {
  const lib = await import('@imgly/background-removal');
  const totals = new Map();
  let processing = false;
  const result = await lib.removeBackground(blob, {
    publicPath: new URL(MODEL_URL, window.location.href).href,
    model: pickModel(),
    output: { format: 'image/png' },
    progress: (key, current, total) => {
      if (key.startsWith('fetch')) {
        totals.set(key, [current, total]);
        let c = 0, t = 0;
        for (const [a, b] of totals.values()) { c += a; t += b; }
        if (t > 0) onProgress(Math.min(0.99, c / t), 'download');
      } else if (!processing) {
        processing = true;
        onProgress(1, 'process');
      }
    },
  });
  return result;
}
