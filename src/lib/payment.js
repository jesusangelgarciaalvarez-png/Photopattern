// Payment integration point. Real Stripe is NOT connected yet.
//
// How it works today:
//  - Each purchase grants "credits" (1 for Single, 3 for Bundle).
//  - Unlocking a photo's pattern consumes 1 credit; that photo stays unlocked
//    (the user can change type/size/colors for the same photo freely).
//  - Demo mode (VITE_DEMO_MODE=true or ?demo=1) simulates a successful checkout.
//  - Real checkout (VITE_CHECKOUT_ENABLED=true + STRIPE_SECRET_KEY in the
//    Pages env): startCheckout() -> functions/api/checkout.js -> Stripe;
//    back on the site completeCheckout() -> functions/api/verify.js -> credits.
//    Prices live in functions/api/*.js (PLANS) and below; keep them equal.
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

const PENDING = 'pp_checkout_v1';
const REDEEMED = 'pp_redeemed_v1';

function randomNonce() {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Start checkout for a plan.
 * @param {{lang?: string, photoId?: string, designId?: string}} ctx
 * @returns {Promise<'demo'|'redirect'|'unavailable'>}
 */
export async function startCheckout(planId, ctx = {}) {
  if (isDemoMode()) return 'demo';
  if (!CHECKOUT_ENABLED) return 'unavailable';
  const nonce = randomNonce();
  try {
    localStorage.setItem(PENDING, JSON.stringify({ nonce, plan: planId, photoId: ctx.photoId || null, designId: ctx.designId || null, at: Date.now() }));
  } catch { /* private mode: verification will still work in this tab */ }
  const res = await fetch('/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plan: planId, nonce, lang: ctx.lang }),
  });
  if (res.status === 503) return 'unavailable';
  if (!res.ok) throw new Error('checkout_failed');
  const { url } = await res.json();
  window.location.href = url;
  return 'redirect';
}

function cleanUrl() {
  const u = new URL(window.location.href);
  u.searchParams.delete('session_id');
  u.searchParams.delete('checkout');
  window.history.replaceState(null, '', u.pathname + u.search + u.hash);
}

/**
 * Call once on page load. Handles the return from Stripe Checkout.
 * @returns {Promise<null|{status:'paid'|'cancel'|'error', photoId?:string, designId?:string}>}
 */
export async function completeCheckout() {
  let params;
  try { params = new URLSearchParams(window.location.search); } catch { return null; }
  const sessionId = params.get('session_id');
  const cancelled = params.get('checkout') === 'cancel';
  if (!sessionId && !cancelled) return null;
  let pending = null;
  try { pending = JSON.parse(localStorage.getItem(PENDING)); } catch { /* ignore */ }
  cleanUrl();
  if (cancelled) return { status: 'cancel', photoId: pending?.photoId, designId: pending?.designId };
  let redeemed = [];
  try { redeemed = JSON.parse(localStorage.getItem(REDEEMED)) || []; } catch { /* ignore */ }
  if (redeemed.includes(sessionId)) return { status: 'paid', photoId: pending?.photoId, designId: pending?.designId };
  if (!pending?.nonce) return { status: 'error' };
  try {
    const res = await fetch(`/api/verify?session_id=${encodeURIComponent(sessionId)}&nonce=${pending.nonce}`);
    if (!res.ok) return { status: 'error' };
    const { credits } = await res.json();
    if (!credits) return { status: 'error' };
    try { localStorage.setItem(REDEEMED, JSON.stringify([...redeemed, sessionId].slice(-50))); } catch { /* ignore */ }
    grantCredits(credits);
    if (pending.photoId) unlockPhoto(pending.photoId);
    try { localStorage.removeItem(PENDING); } catch { /* ignore */ }
    return { status: 'paid', photoId: pending.photoId, designId: pending.designId };
  } catch {
    return { status: 'error' };
  }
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
