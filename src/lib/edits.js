// Color edits after conversion: replace a thread with another real DMC color,
// or merge one color into another. Edits are a small list of operations that
// is re-applied on top of the generated pattern.
import { DMC, EMPTY, finalize } from './quantize.js';
import { deltaE2000, rgbToHex } from './color.js';
import { withRegions } from './pbn.js';

/** Stable key of a palette entry: DMC code for threads/drills, hex for paints. */
export const colorKey = (p) => p.code || rgbToHex(...p.rgb);

/** The n real DMC colors closest to `lab`, excluding codes in `exclude`. */
export function similarDmc(lab, exclude = new Set(), n = 8) {
  return DMC.filter((d) => !exclude.has(d.code))
    .map((d) => ({ ...d, deltaE: deltaE2000(lab, d.lab) }))
    .sort((a, b) => a.deltaE - b.deltaE)
    .slice(0, n);
}

/** Other palette colors sorted by similarity (merge targets). */
export function mergeTargets(pattern, index) {
  const src = pattern.palette[index];
  return pattern.palette
    .map((p, i) => ({ ...p, index: i, deltaE: deltaE2000(src.lab, p.lab) }))
    .filter((p) => p.index !== index)
    .sort((a, b) => a.deltaE - b.deltaE);
}

export function applyEdits(pattern, type, edits) {
  if (!pattern || !edits?.length) return pattern;
  let palette = pattern.palette.map((p) => ({ ...p }));
  let indices = new Uint16Array(pattern.indices);
  const find = (key) => palette.findIndex((p) => colorKey(p) === key);
  for (const e of edits) {
    const from = find(e.from);
    if (from < 0) continue;
    if (e.op === 'replace') {
      const target = DMC.find((d) => d.code === e.to);
      if (!target) continue;
      const existing = find(target.code);
      if (existing >= 0 && existing !== from) {
        for (let i = 0; i < indices.length; i++) if (indices[i] === from) indices[i] = existing;
      } else {
        palette[from] = { ...palette[from], code: target.code, name: target.name, rgb: target.rgb, lab: target.lab };
      }
    } else if (e.op === 'merge') {
      const into = find(e.into);
      if (into < 0 || into === from) continue;
      for (let i = 0; i < indices.length; i++) if (indices[i] === from) indices[i] = into;
    }
  }
  const fin = finalize(indices, palette, pattern.width, pattern.height);
  const out = { ...pattern, ...fin, edited: true };
  return type === 'pbn' ? { ...out, ...withRegions(fin) } : out;
}

export { EMPTY };
