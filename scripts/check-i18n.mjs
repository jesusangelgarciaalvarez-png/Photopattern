// Verifies en/es/fr have exactly the same keys (and array lengths).
import fs from 'node:fs';
const load = (l) => JSON.parse(fs.readFileSync(new URL(`../src/i18n/${l}.json`, import.meta.url)));
const flat = (o, p = '', out = {}) => {
  for (const [k, v] of Object.entries(o)) {
    const key = p ? `${p}.${k}` : k;
    if (v && typeof v === 'object') flat(v, key, out); else out[key] = v;
  }
  return out;
};
const base = flat(load('en'));
let bad = 0;
for (const l of ['es', 'fr']) {
  const f = flat(load(l));
  for (const k of Object.keys(base)) if (!(k in f)) { console.error(`[${l}] missing ${k}`); bad++; }
  for (const k of Object.keys(f)) if (!(k in base)) { console.error(`[${l}] extra ${k}`); bad++; }
}
if (bad) process.exit(1);
console.log(`i18n OK: ${Object.keys(base).length} keys in en/es/fr`);
