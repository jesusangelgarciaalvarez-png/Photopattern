// PhotoPattern – inbox ("buzón")
// ---------------------------------------------------------------------------
// Takes every image dropped in the repository folder `buzon/` (optionally in
// a subfolder = category, e.g. buzon/animals/lobo.png), and:
//   1. With Gemini (if GEMINI_API_KEY is set): picks the category when there
//      is no subfolder, writes an appealing title in EN/ES/FR and rates the
//      image as a stitching pattern (informative only – your picks are kept).
//      Without Gemini: title from the file name, category from the subfolder.
//   2. Copies it to raw/<category>/ with its titles and runs the normal sync
//      (WebP, difficulty, catalog.json, upload to R2).
//   3. Prints the list of processed files (the GitHub workflow then removes
//      them from buzon/ so the folder stays empty).
//
// Usage: node process-inbox.mjs <path-to-buzon> [--dry-run]
// ---------------------------------------------------------------------------
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import 'dotenv/config';
import { sync, pullCatalog, slugify, log, RAW, CATALOG } from './sync-r2.mjs';
import { textJson, rate, hasGemini } from './generate-gemini.mjs';

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif' };
const CATEGORIES = ['christmas', 'winter', 'animals', 'landscapes', 'valentines', 'florals', 'abstract', 'muertos', 'halloween', 'japan', 'faith', 'baby'];
const argv = process.argv.slice(2);
const INBOX = path.resolve(argv.find((a) => !a.startsWith('--')) || '../../buzon');
const DRY = argv.includes('--dry-run');
const prettify = (s) => s.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

async function listInbox() {
  const out = [];
  async function walk(dir, category) {
    for (const e of await fs.readdir(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) await walk(p, category || slugify(e.name));
      else if (IMAGE_EXT.has(path.extname(e.name).toLowerCase())) out.push({ file: p, category });
    }
  }
  if (existsSync(INBOX)) await walk(INBOX, null);
  return out;
}

async function describe(file, category) {
  const ext = path.extname(file).toLowerCase();
  const base = slugify(path.basename(file));
  const fallback = { category: category || 'animals', title: { en: prettify(base), es: prettify(base), fr: prettify(base) }, qa: null };
  if (!hasGemini()) return fallback;
  try {
    const b64 = (await fs.readFile(file)).toString('base64');
    const info = await textJson(`This picture will be sold as a cross-stitch / diamond painting / paint-by-numbers design.
${category ? `Its category is "${category}".` : `Choose its category from: ${CATEGORIES.join(', ')}.`}
Write a short, appealing title (2–5 words) in English, Spanish and French – natural in each language, no quotes.
Return JSON {"category": "...", "title": {"en": "...", "es": "...", "fr": "..."}}.`, [b64], MIME[ext]);
    const qa = await rate(b64, MIME[ext]).catch(() => null);
    const cat = category || (CATEGORIES.includes(info.category) ? info.category : fallback.category);
    const t = info.title || {};
    return { category: cat, title: { en: t.en || fallback.title.en, es: t.es || t.en || fallback.title.es, fr: t.fr || t.en || fallback.title.fr }, qa };
  } catch (e) {
    log.warn(`${path.basename(file)}: Gemini not available (${e.message.slice(0, 80)}) – using the file name as title.`);
    return fallback;
  }
}

async function main() {
  console.log(`PhotoPattern – inbox ${INBOX}${DRY ? ' (dry run)' : ''}`);
  const items = await listInbox();
  if (!items.length) { log.info('The inbox is empty.'); return; }
  if (!DRY) await pullCatalog();
  const taken = new Set();
  if (existsSync(CATALOG)) {
    try { for (const d of JSON.parse(await fs.readFile(CATALOG, 'utf8')).designs || []) taken.add(d.id); } catch { /* ignore */ }
  }

  log.step(`Preparing ${items.length} image(s)`);
  const done = [];
  for (const it of items) {
    const meta = await describe(it.file, it.category);
    const category = slugify(meta.category);
    let name = slugify(meta.title.en);
    for (let n = 2; taken.has(`${category}-${name}`) || existsSync(path.join(RAW, category, `${name}.png`)); n++) name = `${slugify(meta.title.en)}-${n}`;
    taken.add(`${category}-${name}`);
    const dir = path.join(RAW, category);
    await fs.mkdir(dir, { recursive: true });
    const ext = path.extname(it.file).toLowerCase();
    await fs.copyFile(it.file, path.join(dir, `${name}${ext}`));
    await fs.writeFile(path.join(dir, `${name}.json`), JSON.stringify({ title: meta.title, source: 'owner', qa: meta.qa }, null, 2));
    log.ok(`${path.relative(INBOX, it.file)} → ${category}/${name} – “${meta.title.es}”${meta.qa ? ` (${meta.qa.score}/10)` : ''}`);
    done.push(it.file);
  }

  log.step('Sync');
  const res = await sync({ dryRun: DRY, pull: !DRY });
  if (res.failed) throw new Error('Some images could not be processed – the inbox was not emptied.');
  // List for the workflow (one path per line) so it can remove them from buzon/.
  await fs.writeFile(path.resolve('processed.txt'), done.map((f) => path.relative(path.resolve(INBOX, '..'), f)).join('\n') + '\n');
  log.ok(`${done.length} image(s) published.`);
}

main().catch((e) => {
  log.err(e.message);
  process.exitCode = 1;
});
