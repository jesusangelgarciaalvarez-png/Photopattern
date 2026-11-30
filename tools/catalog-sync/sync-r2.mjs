// PhotoPattern – catalog sync
// ---------------------------------------------------------------------------
// Reads images from raw/<category>/, converts new or changed ones to
// optimized WebP (+ thumbnail) in build/catalog/<category>/, updates
// build/catalog/catalog.json (keeping titles/labels you edited by hand) and
// uploads what changed to Cloudflare R2 (S3-compatible API).
//
// Usage (in the folder that contains raw/, build/ and .env):
//   node sync-r2.mjs              process + upload
//   node sync-r2.mjs --dry-run    process only, no upload (for testing)
//   node sync-r2.mjs --force      re-process and re-upload everything
// ---------------------------------------------------------------------------
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import 'dotenv/config';
import sharp from 'sharp';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { fileURLToPath } from 'node:url';

const ROOT = process.cwd();
export const RAW = path.join(ROOT, 'raw');
const OUT = path.join(ROOT, 'build', 'catalog');
export const CATALOG = path.join(OUT, 'catalog.json');
const STATE = path.join(ROOT, 'build', '.sync-state.json');
const ARGS = new Set(process.argv.slice(2));
let DRY = ARGS.has('--dry-run');
let FORCE = ARGS.has('--force');
const PULL = ARGS.has('--pull');

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.tif', '.tiff']);
// Big enough for a 250-stitch pattern; quality high to keep edges crisp.
const MAX_SIDE = 1600;
const THUMB_SIDE = 480;
const WEBP = { quality: 90, effort: 5, smartSubsample: true };
const WEBP_THUMB = { quality: 80, effort: 5 };

// Default labels for known categories (you can edit them in catalog.json;
// the script never overwrites your edits).
const DEFAULT_LABELS = {
  christmas: { en: 'Christmas', es: 'Navidad', fr: 'Noël' },
  winter: { en: 'Winter', es: 'Invierno', fr: 'Hiver' },
  animals: { en: 'Animals & pets', es: 'Animales y mascotas', fr: 'Animaux' },
  landscapes: { en: 'Landscapes', es: 'Paisajes', fr: 'Paysages' },
  valentines: { en: 'Love & Valentine’s', es: 'Amor y San Valentín', fr: 'Amour et Saint-Valentin' },
  florals: { en: 'Flowers', es: 'Flores', fr: 'Fleurs' },
  abstract: { en: 'Abstract', es: 'Abstracto', fr: 'Abstrait' },
  muertos: { en: 'Day of the Dead', es: 'Día de Muertos', fr: 'Jour des Morts' },
  japan: { en: 'Japan & anime style', es: 'Japón y estilo anime', fr: 'Japon et style manga' },
  faith: { en: 'Faith', es: 'Fe', fr: 'Foi' },
  halloween: { en: 'Halloween', es: 'Halloween', fr: 'Halloween' },
  baby: { en: 'Baby & birth', es: 'Bebés y nacimientos', fr: 'Bébé et naissance' },
};

export const log = {
  info: (m) => console.log(`  ${m}`),
  ok: (m) => console.log(`  ✔ ${m}`),
  warn: (m) => console.warn(`  ⚠ ${m}`),
  err: (m) => console.error(`  ✖ ${m}`),
  step: (m) => console.log(`\n▶ ${m}`),
};

/** "Golden Retriever (2).JPG" → "golden-retriever-2" */
export function slugify(name) {
  return name
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'design';
}

/** "golden-retriever-2" → "Golden Retriever 2" */
const titleFromSlug = (s) => s.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

const sha1 = (buf) => crypto.createHash('sha1').update(buf).digest('hex');

async function readJson(file, fallback) {
  if (!existsSync(file)) return fallback;
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (e) {
    throw new Error(`Could not read ${path.relative(ROOT, file)} (invalid JSON?): ${e.message}`);
  }
}

async function writeJson(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

/**
 * Difficulty estimate (easy / medium / hard) from an 80 px version:
 * share of neighbouring pixels with a clearly different color + color spread.
 * You can change "level" by hand in catalog.json; it is then kept.
 */
async function estimateLevel(input) {
  const { data, info } = await sharp(input).resize(80, 80, { fit: 'inside' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  let changes = 0, pairs = 0;
  const px = (x, y) => (y * w + x) * 3;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = px(x, y);
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        if (x + dx >= w || y + dy >= h) continue;
        const j = px(x + dx, y + dy);
        const d = Math.abs(data[i] - data[j]) + Math.abs(data[i + 1] - data[j + 1]) + Math.abs(data[i + 2] - data[j + 2]);
        if (d > 60) changes++;
        pairs++;
      }
    }
  }
  const ratio = changes / pairs;
  return ratio < 0.2 ? 'easy' : ratio < 0.3 ? 'medium' : 'hard';
}

async function listRaw() {
  if (!existsSync(RAW)) {
    await fs.mkdir(RAW, { recursive: true });
    log.warn(`Created empty folder ${RAW}. Put images in raw/<category>/ and run again.`);
    return [];
  }
  const files = [];
  for (const cat of await fs.readdir(RAW, { withFileTypes: true })) {
    if (!cat.isDirectory()) continue;
    const category = slugify(cat.name);
    const dir = path.join(RAW, cat.name);
    for (const f of await fs.readdir(dir, { withFileTypes: true })) {
      if (!f.isFile() || !IMAGE_EXT.has(path.extname(f.name).toLowerCase())) continue;
      files.push({ category, file: path.join(dir, f.name), name: f.name });
    }
  }
  return files;
}

function r2Client() {
  const need = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET'];
  const missing = need.filter((k) => !process.env[k] || process.env[k].startsWith('your_'));
  if (missing.length) throw new Error(`Missing values in .env: ${missing.join(', ')} (see .env.example)`);
  return new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT || `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    forcePathStyle: !!process.env.R2_ENDPOINT,
    credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY },
  });
}

async function upload(client, localFile, key, contentType, cacheControl) {
  const body = await fs.readFile(localFile);
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await client.send(new PutObjectCommand({
        Bucket: process.env.R2_BUCKET, Key: key, Body: body, ContentType: contentType, CacheControl: cacheControl,
      }));
      return;
    } catch (e) {
      if (attempt === 3) throw new Error(`Upload failed for ${key}: ${e.name || ''} ${e.message}`);
      log.warn(`Retrying ${key} (${attempt}/3)…`);
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    }
  }
}

const prefixKey = (p) => {
  const prefix = (process.env.R2_PREFIX ?? 'catalog').replace(/^\/+|\/+$/g, '');
  return prefix ? `${prefix}/${p}` : p;
};

/**
 * Download the current catalog.json from R2 (used on a fresh machine or in
 * GitHub Actions, where build/ starts empty) so existing designs, titles and
 * edits are kept.
 */
export async function pullCatalog() {
  if (existsSync(CATALOG)) return;
  try {
    const res = await r2Client().send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET, Key: prefixKey('catalog.json') }));
    const text = await res.Body.transformToString('utf-8');
    const parsed = JSON.parse(text); // refuse to continue with a broken catalog
    if (!Array.isArray(parsed.designs)) throw new Error('catalog.json in R2 has no "designs" list');
    await fs.mkdir(OUT, { recursive: true });
    await fs.writeFile(CATALOG, text, 'utf8');
    log.ok(`Downloaded the current catalog.json from R2 (${parsed.designs.length} designs)`);
  } catch (e) {
    if (e.name === 'NoSuchKey' || e.$metadata?.httpStatusCode === 404) log.info('No catalog.json in R2 yet – starting a new one.');
    else throw new Error(`Could not download catalog.json from R2: ${e.name || ''} ${e.message}`);
  }
}

/**
 * Process + upload. Options: { dryRun, force, pull, markNew(entry) }.
 * markNew lets callers add fields (title, source…) to brand-new entries.
 */
export async function sync(opts = {}) {
  if (opts.dryRun !== undefined) DRY = opts.dryRun;
  if (opts.force !== undefined) FORCE = opts.force;
  console.log(`PhotoPattern catalog sync${DRY ? ' (dry run – nothing is uploaded)' : ''}`);
  console.log(`Folder: ${ROOT}`);
  await fs.mkdir(OUT, { recursive: true });
  if ((opts.pull ?? PULL) && !DRY) await pullCatalog();

  const state = await readJson(STATE, { files: {}, uploaded: {} });
  const catalog = await readJson(CATALOG, { version: 1, updated: null, categories: {}, designs: [] });
  catalog.categories ||= {};
  catalog.designs ||= [];
  const byId = new Map(catalog.designs.map((d) => [d.id, d]));

  // ---- 1. process new / changed images
  log.step('Processing images');
  const raw = await listRaw();
  const usedIds = new Set();
  let processed = 0, skipped = 0, failed = 0;
  for (const r of raw) {
    let id = `${r.category}-${slugify(r.name)}`;
    for (let n = 2; usedIds.has(id); n++) id = `${r.category}-${slugify(r.name)}-${n}`;
    usedIds.add(id);
    const rel = path.relative(RAW, r.file);
    try {
      const buf = await fs.readFile(r.file);
      const hash = sha1(buf);
      const slug = id.slice(r.category.length + 1);
      const outDir = path.join(OUT, r.category);
      const outFile = path.join(outDir, `${slug}.webp`);
      const thumbFile = path.join(outDir, `${slug}-thumb.webp`);
      const unchanged = state.files[rel]?.hash === hash && existsSync(outFile) && existsSync(thumbFile) && byId.has(id);
      if (unchanged && !FORCE) { skipped++; continue; }

      await fs.mkdir(outDir, { recursive: true });
      const base = sharp(buf, { failOn: 'error' }).rotate(); // respect EXIF orientation
      const info = await base.clone()
        .resize(MAX_SIDE, MAX_SIDE, { fit: 'inside', withoutEnlargement: true })
        .webp(WEBP).toFile(outFile);
      await base.clone()
        .resize(THUMB_SIDE, THUMB_SIDE, { fit: 'inside', withoutEnlargement: true })
        .webp(WEBP_THUMB).toFile(thumbFile);
      if (Math.max(info.width, info.height) < 800) log.warn(`${rel} is small (${info.width}×${info.height}); 1200 px or more gives better patterns.`);

      const prev = byId.get(id);
      const autoTitle = titleFromSlug(slug);
      const entry = {
        id,
        category: r.category,
        src: `${r.category}/${slug}.webp`,
        thumb: `${r.category}/${slug}-thumb.webp`,
        width: info.width,
        height: info.height,
        // Hand-edited titles are kept; new entries get the file name in all 3 languages.
        title: prev?.title || { en: autoTitle, es: autoTitle, fr: autoTitle },
        // Set "levelLocked": true in catalog.json to keep a level you chose by hand.
        level: prev?.levelLocked ? prev.level : await estimateLevel(outFile),
        added: prev?.added || new Date().toISOString().slice(0, 10),
        source: prev?.source || 'original',
        hash,
      };
      for (const k of ['levelLocked', 'credit', 'hidden', 'tags', 'prompt', 'qa', 'kind']) if (prev && k in prev) entry[k] = prev[k];
      // Scene backgrounds live in categories named scene-* (see plans/backdrops-200.json).
      if (/^scene/.test(r.category)) entry.kind = 'backdrop';
      if (!prev) {
        // Optional sidecar "<image name>.json" (written by generate-gemini.mjs):
        // { "title": {en,es,fr}, "source": "gemini", "prompt": "..." }
        const side = r.file.replace(/\.[^.]+$/, '.json');
        if (existsSync(side)) {
          const meta = await readJson(side, {});
          if (meta.title?.en) entry.title = { en: meta.title.en, es: meta.title.es || meta.title.en, fr: meta.title.fr || meta.title.en };
          if (meta.source) entry.source = meta.source;
          if (meta.kind === 'backdrop') entry.kind = 'backdrop';
          if (meta.prompt) entry.prompt = meta.prompt;
          if (meta.qa) entry.qa = meta.qa;
        }
        if (opts.markNew) Object.assign(entry, opts.markNew(entry, r) || {});
      }
      byId.set(id, entry);
      state.files[rel] = { hash, id };
      processed++;
      log.ok(`${rel} → ${entry.src} (${info.width}×${info.height}, ${(info.size / 1024).toFixed(0)} KB, ${entry.level})`);
    } catch (e) {
      failed++;
      log.err(`${rel}: ${e.message}`);
    }
  }

  // Entries whose raw file disappeared are kept (so nothing breaks) but reported.
  for (const d of byId.values()) {
    const knownHere = Object.values(state.files).some((f) => f.id === d.id);
    if (!usedIds.has(d.id) && knownHere) log.warn(`${d.id} is in catalog.json but its image is no longer in raw/ (kept; add "hidden": true to hide it).`);
  }

  // ---- 2. catalog.json (categories keep your edited labels)
  for (const d of byId.values()) {
    if (!catalog.categories[d.category]) {
      const def = DEFAULT_LABELS[d.category];
      const label = titleFromSlug(d.category);
      catalog.categories[d.category] = def || { en: label, es: label, fr: label };
    }
  }
  catalog.version = 1;
  catalog.designs = [...byId.values()].sort((a, b) => a.category.localeCompare(b.category) || a.id.localeCompare(b.id));
  const catalogText = JSON.stringify({ ...catalog, updated: null }, null, 2);
  const catalogChanged = state.catalogHash !== sha1(catalogText) || FORCE;
  if (catalogChanged) catalog.updated = new Date().toISOString();
  await writeJson(CATALOG, catalog);
  log.step('catalog.json');
  log.ok(`${catalog.designs.length} designs in ${Object.keys(catalog.categories).length} categories → ${path.relative(ROOT, CATALOG)}`);

  // ---- 3. upload to R2
  log.step(DRY ? 'Upload skipped (dry run)' : 'Uploading to Cloudflare R2');
  let uploaded = 0;
  if (!DRY) {
    const client = r2Client();
    const key = prefixKey;
    for (const d of catalog.designs) {
      if (state.uploaded[d.id] === d.hash && !FORCE) continue;
      // Designs already in R2 whose image isn't on this machine (e.g. pulled catalog).
      if (!existsSync(path.join(OUT, d.src))) continue;
      await upload(client, path.join(OUT, d.src), key(d.src), 'image/webp', 'public, max-age=604800');
      await upload(client, path.join(OUT, d.thumb), key(d.thumb), 'image/webp', 'public, max-age=604800');
      state.uploaded[d.id] = d.hash;
      uploaded++;
      log.ok(`uploaded ${d.src}`);
    }
    if (catalogChanged || uploaded) {
      await upload(client, CATALOG, key('catalog.json'), 'application/json; charset=utf-8', 'public, max-age=300');
      log.ok('uploaded catalog.json');
    }
    if (process.env.R2_PUBLIC_URL) log.info(`Public catalog: ${process.env.R2_PUBLIC_URL.replace(/\/$/, '')}/${key('catalog.json')}`);
  }
  state.catalogHash = sha1(catalogText);
  await writeJson(STATE, state);

  console.log(`\nDone: ${processed} processed, ${skipped} unchanged, ${failed} failed, ${uploaded} uploaded.`);
  if (failed) process.exitCode = 1;
  return { processed, skipped, failed, uploaded, catalog };
}

// Run directly: node sync-r2.mjs [--dry-run] [--force] [--pull]
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  sync().catch((e) => {
    log.err(e.message);
    process.exitCode = 1;
  });
}
