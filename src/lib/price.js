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
