// Materials / legend rows for each pattern type.
import { mixRecipe, BASE_PAINTS } from './paint.js';

export const STITCHES_PER_SKEIN = 1800; // full cross stitches, 2 strands, 14-ct Aida
export const DRILL_MM = 2.5; // standard square drill

export function buildMaterials(pattern, type) {
  const total = pattern.total ?? pattern.width * pattern.height;
  if (type === 'pbn') {
    const rows = pattern.palette.map((p, i) => ({
      index: i,
      num: i + 1,
      rgb: p.rgb,
      count: p.count,
      pct: (p.count / total) * 100,
      recipe: mixRecipe(p.lab),
    }));
    const used = new Set(rows.flatMap((r) => r.recipe.parts.map((x) => x.paint)));
    const paints = BASE_PAINTS.filter((b) => used.has(b.id));
    return { rows, paints, total };
  }
  const rows = pattern.palette.map((p, i) => ({
    index: i,
    code: p.code,
    name: p.name,
    rgb: p.rgb,
    count: p.count,
    skeins: Math.max(1, Math.ceil(p.count / STITCHES_PER_SKEIN)),
    drills: Math.ceil((p.count * 1.1) / 10) * 10,
  }));
  return { rows, total };
}

/** Finished sizes in cm / inches. */
export function finishedSize(pattern, type) {
  if (type === 'diamond') {
    const w = (pattern.width * DRILL_MM) / 10, h = (pattern.height * DRILL_MM) / 10;
    return [{ label: 'drill', cm: [w, h], in: [w / 2.54, h / 2.54] }];
  }
  return [14, 16, 18].map((ct) => {
    const wi = pattern.width / ct, hi = pattern.height / ct;
    return { label: ct, in: [wi, hi], cm: [wi * 2.54, hi * 2.54] };
  });
}
