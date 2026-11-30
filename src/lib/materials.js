// Materials / legend rows / shopping info for each pattern type.
import { mixRecipe, BASE_PAINTS } from './paint.js';

export const STITCHES_PER_SKEIN = 1800; // full cross stitches, 2 strands, 14-ct Aida
export const DRILL_MM = { square: 2.5, round: 2.8 };
export const DRILLS_PER_BAG = 200;
export const FABRIC_MARGIN_CM = 5; // extra fabric on each side for framing/hoop
export const FABRICS = [11, 14, 16, 18];

/** Skeins scale with fabric: bigger stitches on 11-ct use more thread. */
const skeinFactor = (ct) => ({ 11: 1.3, 14: 1, 16: 0.9, 18: 0.8 }[ct] || 1);

export function buildMaterials(pattern, type, settings = {}) {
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
  const f = skeinFactor(settings.fabric || 14);
  const rows = pattern.palette.map((p, i) => ({
    index: i,
    code: p.code,
    name: p.name,
    rgb: p.rgb,
    count: p.count,
    skeins: Math.max(1, Math.ceil((p.count * f) / STITCHES_PER_SKEIN)),
    drills: Math.ceil((p.count * 1.1) / 10) * 10,
  }));
  const drills = rows.reduce((s, r) => s + r.drills, 0);
  const skeins = rows.reduce((s, r) => s + r.skeins, 0);
  return { rows, total, drills, skeins, bags: rows.reduce((s, r) => s + Math.ceil(r.drills / DRILLS_PER_BAG), 0) };
}

/** Finished size of the stitched/painted area in cm and inches. */
export function finishedSize(pattern, type, settings = {}) {
  if (type === 'diamond') {
    const mm = DRILL_MM[settings.drill] || DRILL_MM.square;
    const w = (pattern.width * mm) / 10, h = (pattern.height * mm) / 10;
    return { cm: [w, h], in: [w / 2.54, h / 2.54] };
  }
  const ct = settings.fabric || 14;
  const wi = pattern.width / ct, hi = pattern.height / ct;
  return { ct, in: [wi, hi], cm: [wi * 2.54, hi * 2.54] };
}

/** Fabric / canvas to buy (with margins) in cm and inches. */
export function fabricToBuy(pattern, type, settings = {}) {
  const s = finishedSize(pattern, type, settings);
  const m = type === 'diamond' ? 3 : FABRIC_MARGIN_CM;
  const cm = [Math.ceil(s.cm[0] + 2 * m), Math.ceil(s.cm[1] + 2 * m)];
  return { cm, in: [Math.ceil(cm[0] / 2.54), Math.ceil(cm[1] / 2.54)] };
}

/**
 * Estimated difficulty of a generated pattern:
 * grid crafts – colors, isolated stitches and size; paint by numbers – regions.
 */
export function patternDifficulty(pattern, type) {
  if (!pattern) return null;
  const { width: w, height: h, indices } = pattern;
  if (type === 'pbn') {
    const score = (pattern.regions?.length || 0) / 15 + pattern.palette.length * 0.5;
    return score < 20 ? 'easy' : score < 32 ? 'medium' : 'hard';
  }
  let isolated = 0, cells = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = indices[y * w + x];
      if (v === 65535) continue;
      cells++;
      const same = (x > 0 && indices[y * w + x - 1] === v) || (x < w - 1 && indices[y * w + x + 1] === v)
        || (y > 0 && indices[(y - 1) * w + x] === v) || (y < h - 1 && indices[(y + 1) * w + x] === v);
      if (!same) isolated++;
    }
  }
  const score = pattern.palette.length * 0.6 + (isolated / Math.max(1, cells)) * 100 + cells / 1000;
  return score < 22 ? 'easy' : score < 34 ? 'medium' : 'hard';
}
