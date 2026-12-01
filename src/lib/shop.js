import lucas from '../data/lucas-dmc.json';
// "Where to buy": links to Amazon searches for every material of the pattern
// (threads, drills, paints, fabric/canvas, needles, brushes…), in the store of
// the customer's country. Links are plain search URLs; nothing about the
// photo or the customer is sent. Affiliate tags (Amazon Associates, one per
// store) come from build env vars; without a tag the links still work, just
// without commission:
//   VITE_AMAZON_TAG_US, VITE_AMAZON_TAG_MX, VITE_AMAZON_TAG_ES,
//   VITE_AMAZON_TAG_FR, VITE_AMAZON_TAG_UK      (VITE_SHOP=off hides it all)

const env = import.meta.env;
export const SHOP_ON = env.VITE_SHOP !== 'off';

const STORES = {
  us: { host: 'www.amazon.com', lang: 'en', tag: env.VITE_AMAZON_TAG_US },
  mx: { host: 'www.amazon.com.mx', lang: 'es', tag: env.VITE_AMAZON_TAG_MX },
  es: { host: 'www.amazon.es', lang: 'es', tag: env.VITE_AMAZON_TAG_ES },
  fr: { host: 'www.amazon.fr', lang: 'fr', tag: env.VITE_AMAZON_TAG_FR },
  uk: { host: 'www.amazon.co.uk', lang: 'en', tag: env.VITE_AMAZON_TAG_UK },
};

/** Store for the visitor: browser region first, then the site language. */
export function pickStore(uiLang, locales = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || []) {
  for (const l of locales) {
    const [lang, region = ''] = String(l).split('-');
    const r = region.toUpperCase();
    if (r === 'MX' || (lang === 'es' && r === '419')) return 'mx';
    if (r === 'ES') return 'es';
    if (['FR', 'BE', 'LU', 'MC'].includes(r)) return 'fr';
    if (r === 'GB' || r === 'IE') return 'uk';
    if (r) return 'us'; // other countries: amazon.com ships internationally
  }
  return { es: 'mx', fr: 'fr' }[uiLang] || 'us';
}

export const storeInfo = (store) => STORES[store] || STORES.us;
export const hasAffiliate = (store) => !!storeInfo(store).tag;

function link(store, query) {
  const s = storeInfo(store);
  const tag = s.tag ? `&tag=${encodeURIComponent(s.tag)}` : '';
  return `https://${s.host}/s?k=${encodeURIComponent(query)}${tag}`;
}

const PAINT_NAMES = {
  en: { white: 'titanium white', black: 'mars black', yellow: 'lemon yellow', red: 'cadmium red', blue: 'ultramarine blue', ochre: 'yellow ochre', umber: 'burnt umber' },
  es: { white: 'blanco titanio', black: 'negro marte', yellow: 'amarillo limón', red: 'rojo cadmio', blue: 'azul ultramar', ochre: 'ocre amarillo', umber: 'sombra tostada' },
  fr: { white: 'blanc de titane', black: 'noir de mars', yellow: 'jaune citron', red: 'rouge de cadmium', blue: 'bleu outremer', ochre: 'ocre jaune', umber: "terre d'ombre brûlée" },
};

// Search phrases in the store's language. {x} placeholders are filled below.
const Q = {
  thread: { en: 'DMC {code} embroidery floss', es: 'hilo DMC {code} mouliné', fr: 'fil DMC {code} mouliné' },
  drill: { en: 'diamond painting drills DMC {code}', es: 'diamantes DMC {code} diamond painting', fr: 'diamants DMC {code} broderie diamant' },
  paint: { en: 'acrylic paint {name}', es: 'pintura acrílica {name}', fr: 'peinture acrylique {name}' },
  fabric: { en: '{ct} count Aida cloth', es: 'tela Aida {ct} punto de cruz', fr: 'toile Aida {ct} point de croix' },
  needles: { en: 'cross stitch tapestry needles size 24', es: 'agujas punto de cruz tapiz 24', fr: 'aiguilles tapisserie 24 point de croix' },
  hoop: { en: 'embroidery hoop', es: 'bastidor para bordar', fr: 'tambour à broder' },
  blankCanvas: { en: 'blank adhesive canvas diamond painting', es: 'lienzo adhesivo en blanco diamond painting', fr: 'toile adhésive vierge broderie diamant' },
  drillTools: { en: 'diamond painting tools kit pen tray wax', es: 'kit herramientas diamond painting lápiz bandeja cera', fr: 'kit outils broderie diamant stylo plateau' },
  canvas: { en: 'canvas panel for painting', es: 'lienzo para pintar acrílico', fr: 'toile à peindre acrylique' },
  cardstock: { en: 'heavy cardstock paper printer 250gsm', es: 'cartulina A4 250 g para impresora', fr: 'papier cartonné A4 250g imprimante' },
  transfer: { en: 'graphite transfer paper', es: 'papel de calcar grafito transferencia', fr: 'papier carbone graphite transfert' },
  brushes: { en: 'fine detail paint brushes set', es: 'pinceles finos para detalles', fr: 'pinceaux fins pour détails' },
  threadSet: { en: 'DMC embroidery floss set {n} colors', es: 'set hilos DMC {n} colores', fr: 'lot fils DMC {n} couleurs' },
  drillSet: { en: 'diamond painting drills set DMC {n} colors', es: 'set diamantes DMC {n} colores diamond painting', fr: 'lot diamants DMC {n} couleurs broderie diamant' },
  paintSet: { en: 'acrylic paint set primary colors titanium white', es: 'set pintura acrílica colores primarios blanco', fr: 'set peinture acrylique couleurs primaires blanc' },
};

function q(kind, store, vars = {}) {
  const lang = storeInfo(store).lang;
  return (Q[kind][lang] || Q[kind].en).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

/** URL to search one thread / drill / base paint in the store. */
export function shopLink(kind, id, store = 'us') {
  if (!SHOP_ON) return null;
  if (kind === 'dmc') return link(store, q('thread', store, { code: id }));
  if (kind === 'drill') return link(store, q('drill', store, { code: id }));
  if (kind === 'paint') {
    const name = (PAINT_NAMES[storeInfo(store).lang] || PAINT_NAMES.en)[id];
    return name ? link(store, q('paint', store, { name })) : null;
  }
  return null;
}

/** Everything else the craft needs, as [{id, href}] (labels come from i18n kit.<id>). */
export function kitLinks(type, store = 'us', { fabric = 14 } = {}) {
  if (!SHOP_ON) return [];
  const items = type === 'cross'
    ? [['fabric', q('fabric', store, { ct: fabric })], ['needles', q('needles', store)], ['hoop', q('hoop', store)]]
    : type === 'diamond'
      ? [['blankCanvas', q('blankCanvas', store)], ['drillTools', q('drillTools', store)]]
      : [['cardstock', q('cardstock', store)], ['canvas', q('canvas', store)], ['transfer', q('transfer', store)], ['brushes', q('brushes', store)]];
  return items.map(([id, query]) => ({ id, href: link(store, query) }));
}

const SET_SIZES = [36, 50, 100, 150, 200, 447];

/** One link for a whole set (cheaper than color by color for many colors). */
export function setLink(type, store, colors) {
  if (!SHOP_ON) return null;
  const n = SET_SIZES.find((x) => x >= colors) || 447;
  const kind = type === 'cross' ? 'threadSet' : type === 'diamond' ? 'drillSet' : 'paintSet';
  return { n, href: link(store, q(kind, store, { n })) };
}

// --- Luca-S (luca-s.com): one link that fills the cart with every thread ---
// Map built by tools/lucas/build-map.mjs (DMC code -> Shopify variant id).
// Only threads in stock when the map was built are added; the rest are listed
// so the customer can buy them elsewhere (e.g. Amazon). Optional affiliate
// query string via VITE_LUCAS_QUERY (e.g. "ref=photopattern").

export const LUCAS_ON = SHOP_ON && env.VITE_LUCAS !== 'off';

/**
 * @param {{code:string, skeins:number}[]} rows
 * @param {number} fabricCt Aida count (11/14/16/18) or 0 for none
 * @returns {null | {href:string, added:number, total:number, missing:string[], estimate:number, updated:string}}
 */
export function lucasCart(rows, fabricCt = 0) {
  if (!LUCAS_ON || !rows?.length) return null;
  const items = [], missing = [];
  let estimate = 0;
  for (const r of rows) {
    const t = lucas.threads[r.code];
    if (t && t.available) {
      const q = Math.max(1, r.skeins || 1);
      items.push(`${t.id}:${q}`);
      estimate += t.price * q;
    } else missing.push(r.code);
  }
  const f = fabricCt && lucas.fabric[fabricCt];
  if (f) { items.push(`${f.id}:1`); estimate += f.price; }
  if (!items.length) return null;
  const q = env.VITE_LUCAS_QUERY ? `?${String(env.VITE_LUCAS_QUERY).replace(/^\?/, '')}` : '';
  return { href: `https://luca-s.com/cart/${items.join(',')}${q}`, added: items.length - (f ? 1 : 0), total: rows.length, missing, estimate: Math.round(estimate * 100) / 100, updated: lucas.updated };
}
