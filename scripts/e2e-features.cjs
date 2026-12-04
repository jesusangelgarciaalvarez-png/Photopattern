// Feature checks: catalog, realistic preview, color editing, custom size,
// large print, gift page, share image, autosave/resume, mobile catalog.
// Usage: npm run build && node scripts/e2e-features.cjs <outDir>
// Quick check of the new features in a real browser.
const { chromium, devices } = require('playwright');
const { spawn } = require('child_process');
const OUT = require('path').resolve(process.argv[2] || 'e2e-output/features');
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const srv = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4176', '--strictPort'], { cwd: process.cwd(), stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 3000));
  const b = await chromium.launch();
  const errors = [];
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto('http://localhost:4176/?demo=1');
  await p.screenshot({ path: OUT + '/f0-top.png' });
  await p.locator('#catalog').scrollIntoViewIfNeeded(); await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + '/f1-catalog.png' });
  await p.getByTestId('theme-landscapes').click(); await p.waitForTimeout(600);
  await p.screenshot({ path: OUT + '/f1b-landscapes.png' });
  await p.getByTestId('theme-japan').click(); await p.getByTestId('level-easy').click(); await p.waitForTimeout(600);
  await p.screenshot({ path: OUT + '/f1c-japan-easy.png' });
  await p.getByTestId('level-all').click();
  await p.locator('#examples').scrollIntoViewIfNeeded(); await p.waitForTimeout(6000);
  await p.screenshot({ path: OUT + '/f2-examples.png' });
  await p.locator('#why').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/f3-why.png' });
  // pick a realistic design
  await p.locator('#catalog').scrollIntoViewIfNeeded();
  await p.getByTestId('theme-animals').click();
  await p.getByTestId('design-fox-forest').click();
  await p.locator('.reactEasyCrop_Container').waitFor({ timeout: 20000 });
  await p.waitForTimeout(500);
  await p.screenshot({ path: OUT + '/f4-design-crop.png' });
  await p.getByTestId('next').click();
  await p.getByTestId('next').click();
  await p.getByTestId('summary').waitFor({ timeout: 60000 });
  await p.waitForTimeout(500);
  await p.screenshot({ path: OUT + '/f5-settings-real.png' });
  // custom size + large print + easy
  await p.getByRole('radio', { name: /Custom/ }).click();
  await p.getByRole('radio', { name: 'Easier', exact: true }).click();
  await p.getByTestId('large-print').check();
  await p.waitForTimeout(2500);
  await p.screenshot({ path: OUT + '/f6-settings-custom.png', fullPage: false });
  await p.getByTestId('next').click();
  await p.getByTestId('pattern-canvas').waitFor({ timeout: 60000 });
  await p.getByRole('radio', { name: 'How it will look' }).click();
  await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + '/f7-preview-real.png' });
  // edit a color
  await p.getByTestId('edit-0').scrollIntoViewIfNeeded();
  await p.getByTestId('edit-0').click();
  await p.waitForTimeout(300);
  await p.screenshot({ path: OUT + '/f8-edit-sheet.png' });
  await p.locator('[data-testid^="replace-"]').first().click();
  await p.getByTestId('undo-edits').waitFor();
  await p.getByTestId('fabric-buy').scrollIntoViewIfNeeded();
  await p.screenshot({ path: OUT + '/f9-materials.png' });
  // gift + unlock + download
  await p.getByTestId('gift-toggle').click();
  await p.getByTestId('gift-to').fill('Abuela Rosa');
  await p.getByTestId('gift-from').fill('Jesús');
  await p.getByTestId('gift-message').fill('Para que bordes a tu compañero de paseos favorito. ¡Te quiero!');
  await p.getByTestId('buy-single').click();
  await p.getByTestId('buy-continue').click();
  await p.getByTestId('demo-confirm').click();
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.getByTestId('download').click()]);
  await dl.saveAs(OUT + '/gift-largeprint.pdf');
  const [sh] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.getByTestId('share').click()]);
  await sh.saveAs(OUT + '/share.png');
  // autosave + resume
  await p.waitForTimeout(1500);
  await p.reload();
  await p.getByTestId('resume').waitFor({ timeout: 10000 });
  await p.locator('#create').scrollIntoViewIfNeeded();
  await p.screenshot({ path: OUT + '/f10-resume.png' });
  await p.getByTestId('resume-continue').click();
  await p.getByTestId('pattern-canvas').waitFor({ timeout: 60000 });
  await p.screenshot({ path: OUT + '/f11-resumed.png' });
  // mobile
  const m = await (await b.newContext({ ...devices['iPhone 14'] })).newPage();
  m.on('pageerror', e => errors.push('m:' + e.message));
  await m.goto('http://localhost:4176/');
  await m.getByRole('button', { name: 'ES', exact: true }).click();
  await m.screenshot({ path: OUT + '/m0-top.png' });
  await m.locator('#catalog').scrollIntoViewIfNeeded(); await m.waitForTimeout(800);
  await m.screenshot({ path: OUT + '/m1-catalog.png' });
  await m.getByTestId('open-catalog').scrollIntoViewIfNeeded();
  await m.getByTestId('open-catalog').click(); await m.waitForTimeout(600);
  await m.screenshot({ path: OUT + '/m2-catalog-modal.png' });
  console.log('errors:', errors.length); errors.forEach(e => console.log(' !', e.slice(0, 200)));
  await b.close(); srv.kill();
})().catch(e => { console.error(e); process.exit(1); });
