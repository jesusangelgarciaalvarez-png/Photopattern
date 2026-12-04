// Regenerates the 3 landing-page example images (public/examples/*.webp) with
// the real pattern engine. They used to be generated in every visitor's
// browser, which froze slow phones for seconds while scrolling to the prices.
// Usage (from the repo root): node tools/marketing/make-examples.cjs
// Needs Python + Pillow to write WebP.
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const root = path.resolve(__dirname, '../..');
const OUT = path.join(root, 'public/examples');
const PORT = 5199;

(async () => {
  const vite = spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 4000));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`http://localhost:${PORT}/tools/marketing/examples.html`);
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 180000 });
  const items = await page.evaluate(() => window.__examples);
  await browser.close();
  vite.kill();
  fs.mkdirSync(OUT, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-ex-'));
  for (const it of items) {
    const png = path.join(tmp, `${it.name}.png`);
    fs.writeFileSync(png, Buffer.from(it.png.split(',')[1], 'base64'));
    const webp = path.join(OUT, `${it.name}.webp`);
    execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],"WEBP",quality=86,method=6)', png, webp]);
    console.log('wrote', path.relative(root, webp));
  }
})().catch((e) => { console.error(e); process.exit(1); });
