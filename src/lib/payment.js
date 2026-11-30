// Payment integration point. Real Stripe is NOT connected yet.
//
// How it works today:
//  - Each purchase grants "credits" (1 for Single, 3 for Bundle).
//  - Unlocking a photo's pattern consumes 1 credit; that photo stays unlocked
//    (the user can change type/size/colors for the same photo freely).
//  - Demo mode (VITE_DEMO_MODE=true or ?demo=1) simulates a successful checkout.
//
// To go live (see README "Activating payments"):
//  1. Add a Cloudflare Pages Function `functions/api/checkout.js` that creates a
//     Stripe Checkout Session (price IDs for single/bundle) and returns its URL.
//  2. Add `functions/api/verify.js` that, given `session_id`, confirms the
//     session is paid (Stripe API, secret key in Pages env vars) and returns
//     the number of credits. Only then call `grantCredits()`.
//  3. Set CHECKOUT_ENABLED below via VITE_CHECKOUT_ENABLED=true.
import { useEffect, useState } from 'react';

export const PLANS = {
  single: { id: 'single', price: 4.99, credits: 1 },
  bundle: { id: 'bundle', price: 11.99, credits: 3 },
};

const KEY = 'pp_payment_v1';
const EVT = 'pp-payment-change';

const CHECKOUT_ENABLED = import.meta.env.VITE_CHECKOUT_ENABLED === 'true';

export function isDemoMode() {
  if (import.meta.env.VITE_DEMO_MODE === 'true') return true;
  // "?demo=1" only works while real checkout is off, so nobody can skip
  // payment once Stripe is live.
  if (CHECKOUT_ENABLED) return false;
  try {
    const p = new URLSearchParams(window.location.search);
    if (p.get('demo') === '1') sessionStorage.setItem('pp_demo', '1');
    return sessionStorage.getItem('pp_demo') === '1';
  } catch {
    return false;
  }
}

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v && typeof v.credits === 'number' && Array.isArray(v.unlocked)) return v;
  } catch { /* ignore */ }
  return { credits: 0, unlocked: [] };
}

function write(v) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* ignore */ }
  window.dispatchEvent(new Event(EVT));
}

export function grantCredits(n) {
  const s = read();
  write({ ...s, credits: s.credits + n });
}

/** Unlock a photo; returns true if unlocked (already, or by spending a credit). */
export function unlockPhoto(photoId) {
  const s = read();
  if (s.unlocked.includes(photoId)) return true;
  if (s.credits <= 0) return false;
  write({ credits: s.credits - 1, unlocked: [...s.unlocked, photoId].slice(-50) });
  return true;
}

/**
 * Start checkout for a plan.
 * @returns {Promise<'demo'|'redirect'|'unavailable'>}
 */
export async function startCheckout(planId) {
  if (isDemoMode()) return 'demo';
  if (!CHECKOUT_ENABLED) return 'unavailable';
  // Real flow (to implement server-side, see header comment):
  const res = await fetch('/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plan: planId }),
  });
  if (!res.ok) throw new Error('checkout_failed');
  const { url } = await res.json();
  window.location.href = url;
  return 'redirect';
}

/** React hook: { credits, isPaid(photoId) } kept in sync across components. */
export function usePayment(photoId) {
  const [state, setState] = useState(read);
  useEffect(() => {
    const on = () => setState(read());
    window.addEventListener(EVT, on);
    window.addEventListener('storage', on);
    return () => {
      window.removeEventListener(EVT, on);
      window.removeEventListener('storage', on);
    };
  }, []);
  return {
    credits: state.credits,
    isPaid: !!photoId && state.unlocked.includes(photoId),
  };
}
