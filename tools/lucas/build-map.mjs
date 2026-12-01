// Builds src/data/lucas-dmc.json: DMC code -> Luca-S (Shopify) variant id, so the
// site can open luca-s.com with every thread of a pattern already in the cart.
// Re-run now and then (variant ids rarely change):  node tools/lucas/build-map.mjs
import fs from 'node:fs';
const BASE = 'https://luca-s.com';
const out = { updated: new Date().toISOString().slice(0, 10), threads: {}, fabric: {} };
async function getJson(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'PhotoPattern catalog builder' } });
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  return r.json();
}
for (let page = 1; page < 30; page++) {
  const { products } = await getJson(`${BASE}/collections/dmc-stranded-cotton/products.json?limit=250&page=${page}`);
  if (!products.length) break;
  for (const p of products) for (const v of p.variants) {
    const m = /^DMC-(.+)$/i.exec(v.sku || '');
    if (!m) continue;
    const raw = m[1].toUpperCase();
    const code = raw === 'BLANC' ? 'White' : raw === 'ECRU' ? 'Ecru' : raw.replace(/^0+(?=\d)/, '');
    if (!out.threads[code] || v.available) out.threads[code] = { id: v.id, price: Number(v.price), available: !!v.available };
  }
  await new Promise((r) => setTimeout(r, 400)); // be gentle
}
const { products } = await getJson(`${BASE}/collections/aida-fabric/products.json?limit=250`);
for (const ct of [11, 14, 16, 18]) {
  const p = products.find((x) => new RegExp(`Aida ${ct} ct`, 'i').test(x.title));
  if (!p) continue;
  const v = p.variants.find((x) => /white|100\b|blanc/i.test(`${x.title} ${p.title}`) && x.available) || p.variants.find((x) => x.available) || p.variants[0];
  out.fabric[ct] = { id: v.id, price: Number(v.price), title: `${p.title} – ${v.title}` };
}
fs.writeFileSync(new URL('../../src/data/lucas-dmc.json', import.meta.url), JSON.stringify(out) + '\n');
console.log(`threads: ${Object.keys(out.threads).length}, fabric: ${Object.keys(out.fabric).join(',')}`);
