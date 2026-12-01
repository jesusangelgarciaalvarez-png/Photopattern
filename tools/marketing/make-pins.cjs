// Makes Pinterest/social images (1000x1500) for every catalog design, in ES and EN.
// Usage (from the repo root): node tools/marketing/make-pins.cjs <outDir>
// Uses the real pattern engine through the Vite dev server.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const OUT = path.resolve(process.argv[2] || 'marketing-output/pins');
const CATALOG = process.env.CATALOG_URL || 'https://catalog.photopattern.org/catalog';
const PORT = 5198;
const root = path.resolve(__dirname, '../..');
const i18n = { es: require(path.join(root, 'src/i18n/es.json')), en: require(path.join(root, 'src/i18n/en.json')) };

(async () => {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch(proxy ? { proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } } : {});
  const designs = [];
  try {
    // Through the browser so it works behind a proxy too.
    const res = await browser.newContext().then((ctx) => ctx.request.get(`${CATALOG}/catalog.json`));
    const c = await res.json();
    for (const d of c.designs || []) {
      if (d.hidden || d.kind === 'backdrop' || /^scene/.test(d.category)) continue;
      designs.push({ id: d.id, src: `${CATALOG}/${d.src}`, title: { es: d.title?.es || d.title?.en, en: d.title?.en } });
    }
  } catch (e) { console.warn('Remote catalog not reachable:', e.message); }
  for (const d of require(path.join(root, 'src/data/designs.json'))) {
    if (d.source !== 'original') continue;
    designs.push({ id: d.id, src: `/designs/${d.id}.jpg`, title: { es: i18n.es.designs[d.id], en: i18n.en.designs[d.id] } });
  }
  // PINS_ONLY=<regex> renders just the matching design ids (e.g. PINS_ONLY=guadalupe).
  if (process.env.PINS_ONLY) {
    const re = new RegExp(process.env.PINS_ONLY, 'i');
    designs.splice(0, designs.length, ...designs.filter((d) => re.test(d.id)));
  }
  console.log(`${designs.length} designs`);

  const vite = spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 4000));
  const page = await browser.newPage({ viewport: { width: 1000, height: 1500 } });
  // Catalog CORS only allows our domains: serve its images to the local page with an open CORS header.
  await page.route(/catalog\.photopattern\.org/, async (route) => {
    const r = await route.fetch();
    await route.fulfill({ response: r, headers: { ...r.headers(), 'access-control-allow-origin': '*' } });
  });
  const captions = [];
  for (const lang of ['es', 'en']) {
    fs.mkdirSync(path.join(OUT, lang), { recursive: true });
    for (const d of designs) {
      const url = `http://localhost:${PORT}/tools/marketing/pin.html?lang=${lang}&src=${encodeURIComponent(d.src)}&title=${encodeURIComponent(d.title[lang] || d.id)}`;
      await page.goto(url);
      await page.waitForFunction(() => document.title === 'ready', null, { timeout: 120000 });
      const file = path.join(OUT, lang, `${d.id}.jpg`);
      await page.locator('#pin').screenshot({ path: file, type: 'jpeg', quality: 88 });
      captions.push({ lang, file: path.relative(OUT, file), title: d.title[lang] });
      process.stdout.write('.');
    }
  }
  await browser.close();
  vite.kill();
  // Ready-to-paste texts for Pinterest / Facebook / Instagram.
  const txt = { es: [], en: [] };
  for (const c of captions) {
    if (c.lang === 'es') txt.es.push(`${c.file}\nTítulo: Patrón de punto de cruz: ${c.title} | DMC\nDescripción: Patrón de punto de cruz "${c.title}" con colores DMC reales, PDF imprimible. También como diamond painting o pintura por números, ¡o hazlo con la foto de tu mascota! 15% de descuento con NAVIDAD15 hasta el 24 de diciembre. #puntodecruz #diamondpainting #manualidades #regalosnavidad\nEnlace: https://photopattern.org/\n`);
    else txt.en.push(`${c.file}\nTitle: Cross-stitch pattern: ${c.title} | DMC\nDescription: "${c.title}" cross-stitch pattern with real DMC colors, printable PDF. Also as diamond painting or paint by numbers, or make one from your pet's photo! 15% off with NAVIDAD15 until Dec 24. #crossstitch #diamondpainting #crafts #christmasgifts\nLink: https://photopattern.org/\n`);
  }
  fs.writeFileSync(path.join(OUT, 'textos-es.txt'), txt.es.join('\n'));
  fs.writeFileSync(path.join(OUT, 'texts-en.txt'), txt.en.join('\n'));
  console.log(`\nDone: ${captions.length} images in ${OUT}`);
})().catch((e) => { console.error(e); process.exit(1); });
