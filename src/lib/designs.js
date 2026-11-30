// Catalog of ready-made designs: public-domain (CC0) museum artworks,
// color-restored (yellowed varnish removed, levels + vibrance) so patterns
// come out bright. Data: src/data/designs.json (credits, theme, difficulty).
// Names are translated in i18n under designs.<id>, themes under themes.<id>.
import data from '../data/designs.json';

export const THEMES = ['winter', 'love', 'muertos', 'faith', 'japan', 'landscapes', 'animals', 'flowers'];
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
  // 'original' = our own artwork (e.g. made with Gemini); 'art' = museum CC0.
  kind: d.source === 'original' ? 'original' : 'art',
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
  if (m >= 7 && m <= 9) return ['muertos', 'winter', 'animals', 'landscapes', 'japan', 'flowers', 'faith', 'love'];
  if (m >= 10) return ['winter', 'love', 'animals', 'landscapes', 'faith', 'japan', 'flowers', 'muertos'];
  if (m <= 1) return ['love', 'winter', 'animals', 'landscapes', 'flowers', 'faith', 'japan', 'muertos'];
  if (m <= 3) return ['flowers', 'animals', 'love', 'landscapes', 'japan', 'faith', 'winter', 'muertos'];
  return ['landscapes', 'flowers', 'animals', 'love', 'japan', 'faith', 'muertos', 'winter'];
}

/** Image Blob for a design. */
export async function designToBlob(d) {
  const res = await fetch(d.src, { mode: 'cors' });
  if (!res.ok) throw new Error('fetch');
  return res.blob();
}

export const designThumb = (d) => d.thumb;

// ---------------------------------------------------------------------------
// Remote catalog (Cloudflare R2), produced by tools/catalog-sync/sync-r2.mjs.
// Set VITE_CATALOG_URL to the public folder, e.g.
//   https://catalog.photopattern.org/catalog
// Remote designs are merged with the built-in museum designs. If the URL is
// not set or cannot be read, the site simply shows the built-in catalog.
import { useEffect, useState } from 'react';

const CATALOG_URL = (import.meta.env.VITE_CATALOG_URL || '').replace(/\/+$/, '');

// R2 categories → the site's theme tabs (others become their own tab).
const CATEGORY_TO_THEME = { christmas: 'winter', winter: 'winter', florals: 'flowers', flowers: 'flowers', 'dia-de-muertos': 'muertos', valentines: 'love' };

let remote = { designs: [], labels: {}, scenes: [] };
// Background scenes for step 2 (Gemini, plan kind "backdrop", categories scene-*).
const isSceneEntry = (d) => d.kind === 'backdrop' || /^scene/.test(d.category || '');
let promise = null;

export function loadRemoteCatalog() {
  if (!CATALOG_URL) return Promise.resolve(remote);
  if (!promise) {
    promise = fetch(`${CATALOG_URL}/catalog.json`, { mode: 'cors', cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`catalog ${r.status}`))))
      .then((c) => {
        const labels = {};
        for (const [id, l] of Object.entries(c.categories || {})) labels[CATEGORY_TO_THEME[id] || id] = l;
        const all = (c.designs || []).filter((d) => d && d.id && d.src && !d.hidden);
        const scenes = all.filter(isSceneEntry).map((d) => {
          const v = d.hash ? `?v=${String(d.hash).slice(0, 10)}` : '';
          return { id: `s-${d.id}`, category: d.category, added: d.added || '2000-01-01', title: d.title || {}, src: `${CATALOG_URL}/${d.src}${v}`, thumb: `${CATALOG_URL}/${d.thumb || d.src}${v}` };
        });
        for (const id of Object.keys(labels)) if (/^scene/.test(id)) delete labels[id];
        const designs = all.filter((d) => !isSceneEntry(d))
          .map((d) => {
            const v = d.hash ? `?v=${String(d.hash).slice(0, 10)}` : '';
            return {
              id: `r-${d.id}`,
              theme: CATEGORY_TO_THEME[d.category] || d.category,
              level: ['easy', 'medium', 'hard'].includes(d.level) ? d.level : 'medium',
              added: d.added || '2000-01-01',
              kind: 'remote',
              title: d.title || {},
              src: `${CATALOG_URL}/${d.src}${v}`,
              thumb: `${CATALOG_URL}/${d.thumb || d.src}${v}`,
              credit: d.credit || null,
            };
          });
        remote = { designs, labels, scenes };
        return remote;
      })
      .catch((e) => {
        console.warn('Remote catalog unavailable:', e.message);
        return remote;
      });
  }
  return promise;
}

/** All designs (built-in + remote) and extra theme labels; re-renders when loaded. */
// Museum artworks only fill the catalog until our own (Gemini) catalog is big
// enough; after that only our own designs are shown.
export const MUSEUM_CUTOFF = 100;
export function mergeDesigns(remoteDesigns) {
  const local = remoteDesigns.length >= MUSEUM_CUTOFF ? DESIGNS.filter((d) => d.kind !== 'art') : DESIGNS;
  return [...remoteDesigns, ...local];
}

export function useDesigns() {
  const [state, setState] = useState(() => ({ designs: mergeDesigns(remote.designs), labels: remote.labels }));
  useEffect(() => {
    let alive = true;
    loadRemoteCatalog().then((r) => { if (alive) setState({ designs: mergeDesigns(r.designs), labels: r.labels }); });
    return () => { alive = false; };
  }, []);
  return state;
}

/** Title in the current language (i18n for built-in, catalog.json for remote). */
export function designTitle(d, t, lang) {
  if (d.kind === 'remote') return d.title[lang] || d.title.en || d.id;
  return t(`designs.${d.id}`);
}

/** Theme tab label: i18n for known themes, catalog.json labels for new ones. */
export function themeLabel(id, t, lang, labels) {
  const known = t(`themes.${id}`);
  if (known !== `themes.${id}`) return known;
  const l = labels?.[id];
  return (l && (l[lang] || l.en)) || id;
}

/** Remote background scenes (step 2); [] until the catalog is loaded or when there is none. */
export function useRemoteScenes() {
  const [scenes, setScenes] = useState(remote.scenes);
  useEffect(() => {
    let alive = true;
    loadRemoteCatalog().then((r) => { if (alive) setScenes(r.scenes || []); });
    return () => { alive = false; };
  }, []);
  return scenes;
}
