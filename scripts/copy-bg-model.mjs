// Copies the background-removal model + ONNX runtime files from the
// @imgly/background-removal-data package into dist/bg-model/ so they are
// served from our own domain. Only the files we actually use are copied.
import fs from 'node:fs';
import path from 'node:path';

const src = path.resolve('node_modules/@imgly/background-removal-data/dist');
const out = path.resolve('dist/bg-model');
if (!fs.existsSync(src)) {
  console.error('Missing @imgly/background-removal-data – run npm install.');
  process.exit(1);
}
const resources = JSON.parse(fs.readFileSync(path.join(src, 'resources.json'), 'utf8'));
const KEEP = (key) => !key.includes('training') && !key.includes('.jsep.');
const kept = {};
fs.mkdirSync(out, { recursive: true });
let bytes = 0, files = 0;
for (const [key, entry] of Object.entries(resources)) {
  if (!KEEP(key)) continue;
  kept[key] = entry;
  for (const chunk of entry.chunks) {
    const name = chunk.hash || chunk.name;
    const from = path.join(src, name);
    fs.copyFileSync(from, path.join(out, name));
    bytes += fs.statSync(from).size; files++;
  }
}
fs.writeFileSync(path.join(out, 'resources.json'), JSON.stringify(kept));
console.log(`bg-model: copied ${files} files (${(bytes / 1e6).toFixed(1)} MB) to dist/bg-model/`);
