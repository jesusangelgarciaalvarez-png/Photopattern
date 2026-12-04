// Approximate local price for Mexican visitors ("≈ MX$90"). Checkout still
// charges USD (or MXN when Stripe Adaptive Pricing is on); this is only a hint.
// Rate from VITE_MXN_PER_USD (build var), default 18.5; rounded to MX$5.
import { pickStore } from './shop.js';

const RATE = Number(import.meta.env.VITE_MXN_PER_USD) || 18.5;

/** Peso amount for a USD price, or null when the visitor is not in Mexico. */
export function mxnApprox(usd, uiLang) {
  if (pickStore(uiLang) !== 'mx') return null;
  return Math.round((usd * RATE) / 5) * 5;
}

// Decimal style of the visitor's country: 4.99 in Mexico/US/Canada, 4,99 in
// Spain/France. Uses the browser's region when it matches the site language.
const FALLBACK_LOCALE = { en: 'en-US', es: 'es-MX', fr: 'fr-FR' };
export function priceLocale(uiLang, langs = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || []) {
  for (const l of langs) {
    const [lang, region] = String(l).split('-');
    if (lang === uiLang && region) return l;
  }
  return FALLBACK_LOCALE[uiLang] || 'en-US';
}

/** "4.99 USD" / "4,99 USD" / "$4.99" / "4,99 $ US" for a USD amount. */
export function fmtUsd(usd, uiLang) {
  let n;
  try { n = new Intl.NumberFormat(priceLocale(uiLang), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(usd); } catch { n = usd.toFixed(2); }
  return uiLang === 'en' ? '$' + n : uiLang === 'fr' ? n + ' $ US' : n + ' USD';
}
