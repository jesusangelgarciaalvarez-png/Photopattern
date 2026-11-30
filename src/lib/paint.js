// Approximate acrylic mixing guide for paint by numbers.
// Mixing model: weighted geometric mean of linear-RGB reflectance (a simple,
// well-behaved approximation of subtractive pigment mixing).
import { srgbToLinear, linearToSrgb, rgbToLab, deltaE2000 } from './color.js';

export const BASE_PAINTS = [
  { id: 'white', rgb: [246, 245, 240] },
  { id: 'black', rgb: [28, 28, 30] },
  { id: 'yellow', rgb: [250, 214, 30] },
  { id: 'red', rgb: [200, 32, 42] },
  { id: 'blue', rgb: [34, 52, 160] },
  { id: 'ochre', rgb: [196, 146, 58] },
  { id: 'umber', rgb: [92, 58, 38] },
];

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

function mix(parts) {
  const total = parts.reduce((s, p) => s + p.parts, 0);
  const out = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    let lg = 0;
    for (const p of parts) lg += (p.parts / total) * Math.log(Math.max(1e-4, srgbToLinear(BASE_PAINTS[p.i].rgb[c])));
    out[c] = linearToSrgb(Math.exp(lg));
  }
  return out;
}

let candidates = null;
function buildCandidates() {
  const list = [];
  const n = BASE_PAINTS.length;
  const add = (parts) => {
    const g = parts.reduce((a, p) => gcd(a, p.parts), 0);
    const norm = parts.map((p) => ({ i: p.i, parts: p.parts / g }));
    const rgb = mix(norm);
    list.push({ parts: norm, rgb, lab: rgbToLab(...rgb) });
  };
  for (let a = 0; a < n; a++) add([{ i: a, parts: 1 }]);
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++)
    for (let i = 1; i <= 6; i++) for (let j = 1; j <= 6; j++) add([{ i: a, parts: i }, { i: b, parts: j }]);
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++)
    for (let i = 1; i <= 4; i++) for (let j = 1; j <= 4; j++) for (let k = 1; k <= 4; k++)
      add([{ i: a, parts: i }, { i: b, parts: j }, { i: c, parts: k }]);
  return list;
}

/** Best recipe for a target color: [{paint:id, parts}], deltaE. */
export function mixRecipe(lab) {
  if (!candidates) candidates = buildCandidates();
  let best = null, bd = Infinity;
  for (const c of candidates) {
    // Slight penalty for complexity so simple recipes win ties.
    const e = deltaE2000(lab, c.lab) + (c.parts.length - 1) * 0.6;
    if (e < bd) { bd = e; best = c; }
  }
  return {
    parts: best.parts
      .slice()
      .sort((a, b) => b.parts - a.parts)
      .map((p) => ({ paint: BASE_PAINTS[p.i].id, parts: p.parts })),
    rgb: best.rgb,
    deltaE: deltaE2000(lab, best.lab),
  };
}
