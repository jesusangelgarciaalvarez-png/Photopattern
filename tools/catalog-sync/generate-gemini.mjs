// PhotoPattern – automatic weekly designs with Gemini
// ---------------------------------------------------------------------------
// 1. Asks a Gemini text model for N new design ideas for the coming season
//    (or reads them from a prompts file), with titles in EN/ES/FR.
// 2. Generates each image with a Gemini image model ("Nano Banana").
// 3. Quality gate: Gemini rates each image as a stitching pattern (1–10);
//    images below MIN_SCORE are discarded.
// 4. Saves the approved images to raw/<category>/ (+ a .json with titles)
//    and runs the normal sync: WebP, difficulty, catalog.json, upload to R2.
//
// Usage:
//   node generate-gemini.mjs                    weekly run (ideas + images + upload)
//   node generate-gemini.mjs --count 3          how many designs to make
//   node generate-gemini.mjs --from prompts.json   use your own list of ideas
//   node generate-gemini.mjs --plan plans/launch-500.json --limit 100
//                                               bulk: fill each category up to its target
//   node generate-gemini.mjs --dry-run          generate + process, no upload
// ---------------------------------------------------------------------------
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import 'dotenv/config';
import { sync, pullCatalog, slugify, log, RAW, CATALOG } from './sync-r2.mjs';
import { fileURLToPath } from 'node:url';

const API = (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
const KEY = process.env.GEMINI_API_KEY;
export const hasGemini = () => !!KEY && !KEY.startsWith('your_');
const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : def;
};
const DRY = argv.includes('--dry-run');
const COUNT = Math.max(1, Math.min(20, Number(arg('--count', process.env.WEEKLY_COUNT || 5))));
const FROM = arg('--from', null);
const PLAN = arg('--plan', null);
// Max approved images in one run (bulk plans run in several batches).
const LIMIT = Math.max(1, Number(arg('--limit', process.env.BULK_LIMIT || 100)));
const MIN_SCORE = Number(process.env.MIN_QA_SCORE || 8);
const PACE_MS = Number(process.env.GEMINI_PACE_MS || 6000);
const MAX_TRIES = 2; // attempts per idea before giving up on it

// Seasonal calendar (crafters start 8–12 weeks ahead).
function upcomingThemes(date = new Date()) {
  const m = date.getMonth();
  const plan = {
    0: ['valentines', 'florals', 'animals', 'landscapes'],
    1: ['florals', 'animals', 'landscapes', 'valentines'],
    2: ['florals', 'animals', 'landscapes', 'baby'],
    3: ['landscapes', 'florals', 'animals', 'baby'],
    4: ['landscapes', 'animals', 'florals', 'abstract'],
    5: ['halloween', 'muertos', 'landscapes', 'animals'],
    6: ['muertos', 'halloween', 'christmas', 'animals'],
    7: ['christmas', 'muertos', 'winter', 'animals'],
    8: ['christmas', 'winter', 'animals', 'faith'],
    9: ['christmas', 'winter', 'animals', 'faith'],
    10: ['winter', 'valentines', 'animals', 'landscapes'],
    11: ['valentines', 'winter', 'animals', 'florals'],
  };
  return plan[m];
}

// What makes a picture convert well to cross-stitch / diamonds / paint by numbers.
const STYLE = [
  'High quality, highly detailed, photorealistic or richly painted artwork',
  'one clear main subject, centered, filling most of the frame',
  'sharp focus, strong but natural contrast, rich vivid colors, beautiful lighting',
  'simple, slightly blurred background that separates well from the subject',
  'square composition, no text, no letters, no logos, no watermark, no border or frame',
  'no real people, no famous characters, no brands or trademarks',
].join('; ');

// Scene backgrounds (plan "kind": "backdrop"): customers place their pet or
// family photo in front of them, so the scene must be EMPTY.
const BACKDROP_STYLE = [
  'Background scene only, completely empty of people and animals',
  'eye-level view, open floor or ground space in the lower center foreground where a pet or person could be placed',
  'warm, inviting, richly detailed and realistic or beautifully painted, soft natural lighting, rich colors',
  'the center of the image is calm and uncluttered; interesting details toward the edges and background',
  'square composition, no text, no letters, no logos, no watermark, no border or frame, no brands',
].join('; ');

// ---------------------------------------------------------------------------
// Gemini REST helpers (model names change often: we auto-detect if needed)
async function api(pathname, body, method = 'POST') {
  if (!KEY || KEY.startsWith('your_')) throw new Error('Missing GEMINI_API_KEY in .env (get one at aistudio.google.com → Get API key).');
  const TRIES = 7;
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    const res = await fetch(`${API}/${pathname}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.ok) return res.json();
    const text = await res.text();
    if ((res.status === 429 || res.status >= 500) && attempt < TRIES) {
      // Per-minute quotas: wait long enough for the window to reset (honor Retry-After).
      const ra = Number(res.headers.get('retry-after')) || 0;
      const wait = Math.max(ra, res.status === 429 ? Math.min(120, 20 * attempt) : 5 * attempt);
      log.warn(`Gemini busy (${res.status}), retrying in ${wait}s…`);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    const err = new Error(`Gemini ${res.status}: ${text.slice(0, 700)}`);
    err.status = res.status;
    throw err;
  }
}

let modelCache = null;
async function listModels() {
  if (!modelCache) {
    const out = [];
    let token = '';
    do {
      const r = await api(`models?pageSize=200${token ? `&pageToken=${token}` : ''}`, null, 'GET');
      out.push(...(r.models || []));
      token = r.nextPageToken || '';
    } while (token);
    modelCache = out;
  }
  return modelCache;
}

/** Use the configured model, or pick the best available one. */
const picked = {};
async function pickModel(kind) {
  if (!picked[kind]) picked[kind] = choose(kind);
  return picked[kind];
}
async function choose(kind) {
  const env = kind === 'image' ? process.env.GEMINI_IMAGE_MODEL : process.env.GEMINI_TEXT_MODEL;
  if (env) return env.replace(/^models\//, '');
  const models = (await listModels()).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'));
  const names = models.map((m) => m.name.replace(/^models\//, ''));
  const score = (n) => {
    let s = 0;
    if (/preview|exp/.test(n)) s -= 1;
    const v = parseFloat((n.match(/gemini-(\d+(\.\d+)?)/) || [])[1] || 0);
    s += v * 10;
    if (kind === 'image') {
      // GEMINI_IMAGE_TIER=flash prefers the cheaper Flash image model ("Nano Banana").
      const flash = process.env.GEMINI_IMAGE_TIER === 'flash';
      if (/pro/.test(n)) s += flash ? -20 : 3;
      if (flash && /flash/.test(n) && !/lite/.test(n)) s += 3;
    }
    else if (/flash/.test(n) && !/lite/.test(n)) s += 2;
    return s;
  };
  const pool = names.filter((n) => (kind === 'image'
    ? /image/.test(n) && /gemini/.test(n)
    : /^gemini/.test(n) && !/image|tts|live|audio|embed|vision|thinking-exp|native/.test(n)));
  if (!pool.length) throw new Error(`No Gemini ${kind} model available for this API key.`);
  const best = pool.sort((a, b) => score(b) - score(a))[0];
  log.info(`Using ${kind} model: ${best}`);
  return best;
}

function partsOf(r) {
  return r?.candidates?.[0]?.content?.parts || [];
}

export async function textJson(prompt, images = [], mime = 'image/png') {
  const model = await pickModel('text');
  const r = await api(`models/${model}:generateContent`, {
    contents: [{ role: 'user', parts: [...images.map((b64) => ({ inlineData: { mimeType: mime, data: b64 } })), { text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.9 },
  });
  const text = partsOf(r).map((p) => p.text || '').join('');
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Gemini returned invalid JSON: ${text.slice(0, 200)}`);
  }
}

async function generateImage(prompt) {
  const model = await pickModel('image');
  const r = await api(`models/${model}:generateContent`, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1' } },
  });
  const img = partsOf(r).find((p) => p.inlineData?.data);
  if (!img) {
    const reason = r?.candidates?.[0]?.finishReason || r?.promptFeedback?.blockReason || 'no image returned';
    throw new Error(`Image not generated (${reason})`);
  }
  return { b64: img.inlineData.data, mime: img.inlineData.mimeType || 'image/png' };
}

// ---------------------------------------------------------------------------
async function existingTitles() {
  if (!existsSync(CATALOG)) return [];
  try {
    const c = JSON.parse(await fs.readFile(CATALOG, 'utf8'));
    return (c.designs || []).map((d) => d.title?.en).filter(Boolean);
  } catch {
    return [];
  }
}

// Per-category number of images still wanted in this run (plan mode).
const QUOTA = new Map();

async function planIdeas() {
  const plan = JSON.parse(await fs.readFile(PLAN, 'utf8'));
  const backdrop = plan.kind === 'backdrop';
  let designs = [];
  if (existsSync(CATALOG)) {
    try { designs = JSON.parse(await fs.readFile(CATALOG, 'utf8')).designs || []; } catch { /* ignore */ }
  }
  const have = {};
  for (const d of designs) have[d.category] = (have[d.category] || 0) + 1;
  const titles = designs.map((d) => d.title?.en).filter(Boolean);
  let budget = LIMIT;
  const out = [];
  for (const c of plan.categories) {
    const category = slugify(c.category);
    const missing = Math.max(0, c.count - (have[category] || 0));
    const make = Math.min(budget, missing);
    log.info(`${category}: ${have[category] || 0}/${c.count} in catalog${make ? `, making ${make} now` : ' – complete'}`);
    if (make) QUOTA.set(category, make);
    // Ask for ideas in chunks, ~30% extra because some images fail QA.
    let want = Math.ceil(make * 1.3);
    while (want > 0) {
      const n = Math.min(20, want);
      const ideas = await textJson(backdrop ? `You plan background SCENES for PhotoPattern, a site where customers cut out their pet or family photo and place it in front of a scene, then turn it into a cross-stitch, diamond painting or paint-by-numbers pattern (often as a gift). Customers are mostly in the US, Mexico, Spain and France.
Propose exactly ${n} NEW, varied scene ideas for the category "${category}".
Inspiration: ${c.brief || category}.
Every scene must be EMPTY: no people, no animals. Leave open floor or ground space in the lower center for the customer's subject. Vary place, season, colors and time of day.
Never: brands, logos, text or lettering, famous places' trademarks, licensed characters.
Do not repeat any of these existing titles: ${titles.slice(-300).join('; ') || 'none yet'}.
Return JSON: an array of objects {"title": {"en": "...", "es": "...", "fr": "..."} (short, like "By the fireplace", natural in each language), "prompt": "detailed English description of the empty scene for an image generator: place, objects at the edges, colors, lighting"}.` : `You plan the catalog of PhotoPattern, a site that turns pictures into cross-stitch, diamond painting and paint-by-numbers patterns. Buyers are mostly women 35-70 in the US, Mexico, Spain and France.
Propose exactly ${n} NEW, varied, best-selling picture ideas for the category "${category}".
Inspiration: ${c.brief || category}.
Each idea must be clearly different from the others (vary subject, setting, colors and composition). One clear main subject, filling most of the frame.
Never: famous or licensed characters (Disney, Pixar, anime franchises, Pokémon…), brands, logos, celebrities, text or lettering.
Do not repeat any of these existing titles: ${titles.slice(-300).join('; ') || 'none yet'}.
Return JSON: an array of objects {"title": {"en": "...", "es": "...", "fr": "..."} (short, appealing, natural in each language), "prompt": "detailed English description of the image for an image generator: subject, pose, setting, colors, lighting"}.`);
      if (!Array.isArray(ideas) || !ideas.length) break;
      for (const i of ideas) {
        if (!i?.title?.en || titles.includes(i.title.en)) continue;
        titles.push(i.title.en);
        out.push({ ...i, category, kind: backdrop ? 'backdrop' : 'design' });
      }
      want -= n;
    }
    budget -= make;
    if (budget <= 0) break;
  }
  return out;
}

async function getIdeas() {
  if (PLAN) return planIdeas();
  if (FROM) {
    const list = JSON.parse(await fs.readFile(FROM, 'utf8'));
    log.info(`Using ${list.length} ideas from ${FROM}`);
    return list;
  }
  const themes = upcomingThemes();
  const avoid = (await existingTitles()).slice(-150);
  log.info(`Coming season: ${themes.join(', ')}`);
  const ideas = await textJson(`You plan the weekly catalog of PhotoPattern, a site that turns pictures into cross-stitch, diamond painting and paint-by-numbers patterns. Buyers are mostly women 35-70 in the US, Mexico, Spain and France.
Propose exactly ${COUNT} NEW, best-selling picture ideas for the coming season. Spread them over these categories (most important first): ${themes.join(', ')}.
Favourites that sell: pets (cats, dogs), wolves, horses, birds, cozy Christmas scenes, snowy landscapes, flowers, sunsets, lighthouses, hummingbirds, Day of the Dead (marigolds, decorated sugar skulls – original, no Disney/Coco), religious scenes (respectful, original).
Never: famous or licensed characters (Disney, Pixar, anime franchises, Pokémon…), brands, logos, celebrities, text.
Avoid repeating these existing designs: ${avoid.join('; ') || 'none yet'}.
Return JSON: an array of objects {"category": one of [${themes.join(', ')}], "title": {"en": "...", "es": "...", "fr": "..."} (short, appealing, natural in each language), "prompt": "detailed English description of the image for an image generator: subject, pose, setting, colors, lighting"}.`);
  if (!Array.isArray(ideas)) throw new Error('Gemini did not return a list of ideas.');
  return ideas.slice(0, COUNT);
}

export async function rate(b64, mime = 'image/png', kind = 'design') {
  if (kind === 'backdrop') {
    const r = await textJson(`Rate this picture from 1 to 10 as a BACKGROUND SCENE where a customer's pet or family photo will be placed in front (lower center).
10 = beautiful, inviting, high quality scene with a calm, open, empty area in the lower center, coherent perspective at eye level.
Score 1 if there is any person or animal in it. Penalize: clutter in the center, text or watermark, distorted architecture, recognizable brands or characters, muddy or blurry areas.
Return JSON {"score": number, "reason": "short reason in English"}.`, [b64], mime);
    return { score: Number(r.score) || 0, reason: String(r.reason || '').slice(0, 200) };
  }
  const r = await textJson(`Rate this picture from 1 to 10 as a product for a cross-stitch / diamond painting pattern kit buyer.
10 = stunning, the subject is instantly recognizable even when reduced to 150x150 stitches, clean composition, rich colors.
Penalize: blurry or muddy areas, cluttered background, tiny subject, text or watermark, deformed anatomy (extra legs, wrong eyes), recognizable brands or characters.
Return JSON {"score": number, "reason": "short reason in English"}.`, [b64], mime);
  return { score: Number(r.score) || 0, reason: String(r.reason || '').slice(0, 200) };
}

async function main() {
  console.log(`PhotoPattern – Gemini designs (${PLAN ? `plan ${PLAN}, up to ${LIMIT}` : FROM ? `from ${FROM}` : `${COUNT} new ideas`})${DRY ? ' – dry run' : ''}`);
  if (!DRY && !existsSync(CATALOG)) await pullCatalog();

  log.step('Ideas');
  const ideas = await getIdeas();
  ideas.forEach((i, n) => log.info(`${n + 1}. [${i.category}] ${i.title?.en || i.prompt?.slice(0, 50)}`));

  log.step('Generating images');
  let ok = 0;
  const taken = new Set();
  if (existsSync(CATALOG)) {
    try { for (const d of JSON.parse(await fs.readFile(CATALOG, 'utf8')).designs || []) taken.add(d.id); } catch { /* ignore */ }
  }
  let quotaFails = 0; // ideas in a row lost to quota errors even after long retries
  for (const idea of ideas) {
    if (quotaFails >= 3) { log.warn('Gemini quota exhausted (daily or spending limit) – stopping here and publishing what was made.'); break; }
    if (ok >= LIMIT) { log.info(`Reached the limit of ${LIMIT} images for this run.`); break; }
    const category = slugify(idea.category || 'misc');
    if (QUOTA.has(category) && QUOTA.get(category) <= 0) continue; // category done for this run
    const name = slugify(idea.title?.en || idea.prompt || 'design');
    const dir = path.join(RAW, category);
    await fs.mkdir(dir, { recursive: true });
    if (existsSync(path.join(dir, `${name}.png`)) || taken.has(`${category}-${name}`)) { log.warn(`${category}/${name} already exists – skipped`); continue; }
    let saved = false;
    for (let attempt = 1; attempt <= MAX_TRIES && !saved; attempt++) {
      try {
        await new Promise((r) => setTimeout(r, PACE_MS)); // stay under per-minute image quota
        const img = await generateImage(`${idea.prompt}. ${idea.kind === 'backdrop' ? BACKDROP_STYLE : STYLE}`);
        const qa = await rate(img.b64, img.mime, idea.kind);
        if (qa.score < MIN_SCORE) {
          log.warn(`${name}: score ${qa.score}/10 (${qa.reason}) – ${attempt < MAX_TRIES ? 'trying again' : 'discarded'}`);
          continue;
        }
        await fs.writeFile(path.join(dir, `${name}.png`), Buffer.from(img.b64, 'base64'));
        await fs.writeFile(path.join(dir, `${name}.json`), JSON.stringify({ title: idea.title, source: 'gemini', kind: idea.kind || 'design', prompt: idea.prompt, qa }, null, 2));
        log.ok(`${category}/${name}.png – score ${qa.score}/10`);
        saved = true;
        quotaFails = 0;
        ok++;
        if (QUOTA.has(category)) QUOTA.set(category, QUOTA.get(category) - 1);
      } catch (e) {
        log.err(`${name}: ${e.message}`);
        if (e.status === 429) { quotaFails++; break; }
        if (e.status && e.status < 500) break; // bad request / safety block: next idea
      }
    }
  }
  log.info(`${ok} of ${ideas.length} images approved.`);

  log.step('Sync');
  const res = await sync({ dryRun: DRY, pull: true });
  if (ok === 0) process.exitCode = 1;
  return res;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((e) => {
    log.err(e.message);
    process.exitCode = 1;
  });
}
