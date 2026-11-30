// Autosave of the last project in IndexedDB – stays on this device only.
// Nothing here is ever sent anywhere.
const DB = 'photopattern';
const STORE = 'projects';
const KEY = 'last';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    const req = fn(store);
    t.oncomplete = () => { resolve(req?.result); db.close(); };
    t.onerror = () => { reject(t.error); db.close(); };
  });
}

export async function saveProject(data) {
  try { await tx('readwrite', (s) => s.put({ ...data, savedAt: Date.now() }, KEY)); } catch { /* private mode etc. */ }
}

export async function loadProject() {
  try { return (await tx('readonly', (s) => s.get(KEY))) || null; } catch { return null; }
}

export async function clearProject() {
  try { await tx('readwrite', (s) => s.delete(KEY)); } catch { /* ignore */ }
}

export function canvasToBlob(c, type = 'image/png') {
  return new Promise((res) => c.toBlob(res, type));
}

export async function blobToCanvas(blob) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  c.getContext('2d').drawImage(bmp, 0, 0);
  return c;
}

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

const MAX_SIDE = 1200;

/** Crop canvas from the original image (shared by Step 1 and project restore). */
export function makeCropCanvas(img, a, photoId) {
  const scale = Math.min(1, MAX_SIDE / Math.max(a.width, a.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(a.width * scale));
  c.height = Math.max(1, Math.round(a.height * scale));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, a.x, a.y, a.width, a.height, 0, 0, c.width, c.height);
  c.__id = `${photoId}:${a.x},${a.y},${a.width},${a.height}`;
  return c;
}

async function hashBlob(blob) {
  try {
    const buf = await blob.arrayBuffer();
    const h = await crypto.subtle.digest('SHA-256', buf);
    return [...new Uint8Array(h).slice(0, 10)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return Math.random().toString(36).slice(2);
  }
}

/** Turn an image Blob into the tool's photo object { id, url, img, blob }. */
export async function photoFromBlob(blob, extra = {}) {
  const url = URL.createObjectURL(blob);
  const img = await loadImage(url);
  const id = await hashBlob(blob);
  return { id, url, img, blob, ...extra };
}
