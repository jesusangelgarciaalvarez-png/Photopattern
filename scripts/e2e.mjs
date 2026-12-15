// End-to-end check of the full 4-step flow with the sample photo, on desktop
// and iPhone. Requires `npm run build` first. Usage:
//   node scripts/e2e.mjs [outDir]
// Saves screenshots + downloaded PDFs into outDir (default: e2e-output/).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const OUT = path.resolve(process.argv[2] || 'e2e-output');
fs.mkdirSync(OUT, { recursive: true });
const PORT = 4173;
// E2E_BASE=https://photopattern.pages.dev tests the live site (no local server).
const BASE = process.env.E2E_BASE || `http://localhost:${PORT}`;

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(BASE); if (r.ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('preview server did not start');
}

async function run(name, contextOpts, { removeBg = true, lang = 'en', shape = 'square' } = {}) {
  // Behind an HTTPS proxy (CI/sandbox), Chromium needs it passed explicitly.
  const px = process.env.E2E_BASE && (process.env.HTTPS_PROXY || process.env.https_proxy);
  const browser = await chromium.launch(px ? { proxy: { server: px } } : {});
  const ctx = await browser.newContext({ ...contextOpts, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = (n) => page.screenshot({ path: path.join(OUT, `${name}-${n}.png`), fullPage: false });

  await page.goto(`${BASE}/?demo=1`);
  if (lang !== 'en') await page.getByRole('button', { name: lang.toUpperCase(), exact: true }).click();
  await shot('0-landing');

  // Step 1
  await page.getByTestId('sample').click();
  await page.locator('.reactEasyCrop_Container').waitFor();
  await page.getByTestId(`shape-${shape}`).click();
  await page.waitForTimeout(400);
  await page.locator('#create').scrollIntoViewIfNeeded();
  await shot('1-crop');
  await page.getByTestId('next').click();

  // Step 2
  if (removeBg) {
    await page.getByRole('radio').nth(1).click();
    await page.getByTestId('backdrop-floral').waitFor({ timeout: 240000 });
    await page.getByTestId('backdrop-floral').click();
    await page.waitForTimeout(300);
  }
  await shot('2-background');
  await page.getByTestId('next').click();

  // Step 3
  await page.getByTestId('summary').waitFor({ timeout: 60000 });
  await shot('3-settings');
  await page.getByTestId('next').click();

  // Step 4
  await page.getByTestId('pattern-canvas').waitFor({ timeout: 60000 });
  await page.waitForTimeout(300);
  await shot('4-preview');
  await page.locator('[data-testid="materials"]:visible, [data-testid="materials-mobile"]:visible').first().scrollIntoViewIfNeeded();
  await shot('4b-materials');
  await page.getByTestId('unlock').scrollIntoViewIfNeeded();
  await shot('4c-locked');
  {
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.getByTestId('download-sample').click()]);
    await dl.saveAs(path.join(OUT, `${name}-sample-watermarked.pdf`));
  }
  await page.getByTestId('kit-interest').scrollIntoViewIfNeeded();
  await shot('4e-kit');
  await page.getByTestId('kit-want').click();
  await page.getByTestId('kit-thanks').waitFor();
  await shot('4f-kit-thanks');
  await page.getByTestId('unlock').scrollIntoViewIfNeeded();
  await page.getByTestId('buy-single').click();
  await page.getByTestId('buy-continue').click();
  await page.getByTestId('demo-confirm').click();
  await page.getByTestId('download').waitFor();
  await shot('4d-unlocked');

  const pdfs = [];
  const grab = async (label) => {
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.getByTestId('download').click()]);
    const file = path.join(OUT, `${name}-${label}.pdf`);
    await dl.saveAs(file);
    pdfs.push(file);
  };
  await grab('cross-small');

  // Other types / sizes on the same (unlocked) photo.
  const quick = async (groupIndex, optionName) => {
    await page.getByRole('radiogroup').nth(groupIndex).getByRole('radio', { name: optionName, exact: true }).click();
    await page.getByTestId('pattern-canvas').waitFor({ timeout: 90000 });
    await page.waitForTimeout(300);
  };
  const T = { en: ['Cross-stitch', 'Paint by numbers', 'Diamond painting', 'Medium', 'Large'], es: ['Punto de cruz', 'Pintura por números', 'Diamond painting', 'Mediano', 'Grande'] }[lang];
  await quick(1, T[4]);
  await grab('cross-large');
  await quick(0, T[1]);
  await page.getByTestId('pattern-canvas').scrollIntoViewIfNeeded();
  await shot('5-pbn');
  await page.getByTestId('kit-preview').waitFor({ timeout: 30000 });
  await page.getByTestId('kit-offer').scrollIntoViewIfNeeded();
  await shot('5b-kit-pbn');
  await grab('pbn-large');
  await quick(1, T[3]);
  await quick(0, T[2]);
  await page.getByTestId('pattern-canvas').scrollIntoViewIfNeeded();
  await shot('6-diamond');
  await page.getByTestId('kit-preview').waitFor({ timeout: 30000 });
  await page.getByTestId('kit-offer').scrollIntoViewIfNeeded();
  await page.getByTestId('kit-country-MX').click();
  await page.getByTestId('kit-consent').check();
  await shot('6b-kit-diamond');
  // The sample photo is small (451×300): the kit must refuse it for quality.
  await page.getByTestId('kit-lowres').waitFor();
  if (await page.getByTestId('kit-order').isEnabled()) throw new Error('kit order allowed with a low-res photo');
  await grab('diamond-medium');

  // Legal page + language switch
  await page.goto(`${BASE}/privacy`);
  await shot('7-privacy');
  await page.getByRole('button', { name: 'FR', exact: true }).click();
  await page.goto(`${BASE}/`);
  await shot('8-landing-fr');

  await browser.close();
  return { name, errors, pdfs };
}

const server = process.env.E2E_BASE ? { kill() {} } : spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
try {
  if (!process.env.E2E_BASE) await waitForServer();
  const results = [];
  results.push(await run('desktop', { viewport: { width: 1366, height: 900 } }, { shape: 'round' }));
  results.push(await run('iphone', { ...devices['iPhone 14'], locale: 'es-MX' }, { lang: 'es', shape: 'oval' }));
  for (const r of results) {
    console.log(`${r.name}: ${r.pdfs.length} PDFs, ${r.errors.length} console errors`);
    for (const e of r.errors) console.log('  !', e.slice(0, 300));
  }
} finally {
  server.kill();
}
