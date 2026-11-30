// Catalog of ready-made designs: public-domain (CC0) museum artworks,
// color-restored (yellowed varnish removed, levels + vibrance) so patterns
// come out bright. Data: src/data/designs.json (credits, theme, difficulty).
// Names are translated in i18n under designs.<id>, themes under themes.<id>.
import data from '../data/designs.json';

export const THEMES = ['winter', 'muertos', 'faith', 'japan', 'landscapes', 'animals', 'flowers'];
export const LEVELS = ['easy', 'medium', 'hard'];

/** Settings suggested for each difficulty (the user can still change them). */
// Realistic artworks need enough stitches to read well: never below 100.
export const LEVEL_SETTINGS = {
  easy: { size: 'medium', colors: 35, ease: 'detail' },
  medium: { size: 'large', colors: 50, ease: 'photo' },
  hard: { size: 'custom', customSize: 200, colors: 70, ease: 'photo' },
};

export const DESIGNS = data.map((d) => ({
  ...d,
  kind: 'art',
  src: `/designs/${d.id}.jpg`,
  thumb: `/designs/${d.id}-thumb.jpg`,
  credit: { artist: d.artist, title: d.title, date: d.date, museum: d.museum },
}));

/**
 * Themes in seasonal order: what people stitch next comes first
 * (crafters start 8–12 weeks ahead).
 */
export function seasonalThemes(date = new Date()) {
  const m = date.getMonth(); // 0 = Jan
  if (m >= 7 && m <= 9) return ['muertos', 'winter', 'animals', 'japan', 'landscapes', 'flowers', 'faith'];
  if (m >= 10 || m === 0) return ['winter', 'faith', 'animals', 'japan', 'landscapes', 'flowers', 'muertos'];
  if (m <= 3) return ['flowers', 'animals', 'japan', 'landscapes', 'faith', 'winter', 'muertos'];
  return ['landscapes', 'flowers', 'animals', 'japan', 'faith', 'muertos', 'winter'];
}

/** Image Blob for a design. */
export async function designToBlob(d) {
  const res = await fetch(d.src);
  if (!res.ok) throw new Error('fetch');
  return res.blob();
}

export const designThumb = (d) => d.thumb;
