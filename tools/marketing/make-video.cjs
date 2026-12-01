// Renders the 15 s vertical promo video (1080x1920, MP4) with the real engine.
// Usage (repo root): node tools/marketing/make-video.cjs <outDir> [imageUrl]
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const OUT = path.resolve(process.argv[2] || 'marketing-output/video');
const SRC = process.argv[3] || 'https://catalog.photopattern.org/catalog/christmas/golden-holiday-puppy.webp';
const SUBJECT = process.argv[4] || 'pet'; // 'pet' or 'photo'
const root = path.resolve(__dirname, '../..');
const PORT = 5197;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const vite = spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 4000));
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch(proxy ? { proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } } : {});
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.route(/catalog\.photopattern\.org/, async (route) => {
    const r = await route.fetch();
    await route.fulfill({ response: r, headers: { ...r.headers(), 'access-control-allow-origin': '*' } });
  });
  for (const lang of ['es', 'en']) {
    const dir = fs.mkdtempSync(path.join(OUT, `frames-${lang}-`));
    await page.goto(`http://localhost:${PORT}/tools/marketing/video.html?lang=${lang}&subject=${SUBJECT}&src=${encodeURIComponent(SRC)}`);
    await page.waitForFunction(() => document.title === 'ready', null, { timeout: 120000 });
    const n = await page.evaluate(() => window.FRAMES);
    for (let i = 0; i < n; i++) {
      const data = await page.evaluate((k) => window.frame(k), i);
      fs.writeFileSync(path.join(dir, `f${String(i).padStart(4, '0')}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
    }
    const mp4 = path.join(OUT, `photopattern-promo-${lang}.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(dir, 'f%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', mp4]);
    fs.rmSync(dir, { recursive: true, force: true });
    console.log('video', mp4);
  }
  await browser.close();
  vite.kill();
})().catch((e) => { console.error(e); process.exit(1); });
