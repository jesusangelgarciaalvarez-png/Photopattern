// Anonymous step counters ("funnel"): how many visits reach each step of the
// tool, per day and per source (Facebook ad or other). Only the step name, the
// source and the date are stored – never photos, IPs, cookies or personal
// data. Each step is counted once per browser tab (sessionStorage). Same
// switch as the catalog statistics (VITE_STATS_ENABLED + D1 binding DB).
import { STATS_ENABLED } from './catalogStats.js';

export const FUNNEL_STEPS = ['land', 'ad_cta_photo', 'ad_cta_design', 'photo_loaded', 'own_photo', 'sample_photo', 'design', 'background', 'settings', 'preview', 'sample_pdf', 'buy_single', 'buy_bundle', 'to_checkout', 'paid', 'kit_cross', 'kit_pbn', 'kit_diamond', 'kit_checkout', 'kit_paid'];
const SEEN = 'pp_funnel_seen';
const SRC = 'pp_funnel_src';

function session(key, fallback) {
  try { return sessionStorage.getItem(key) ?? fallback; } catch { return fallback; }
}
function setSession(key, value) {
  try { sessionStorage.setItem(key, value); } catch { /* private mode */ }
}

/** 'ad' = Facebook/Instagram ad (fbclid / utm_source), 'google' = Google Ads (gclid / utm_source=google), else 'other'. */
export function visitSource(search = typeof location !== 'undefined' ? location.search : '') {
  const saved = session(SRC, null);
  if (saved) return saved;
  const q = new URLSearchParams(search);
  const tag = q.get('utm_source') || q.get('src') || '';
  const ad = q.has('fbclid') || /^(fb|facebook|instagram|ig|meta)$/i.test(tag);
  const google = q.has('gclid') || q.has('gbraid') || q.has('wbraid') || /^(google|gads|adwords)$/i.test(tag);
  const src = ad ? 'ad' : google ? 'google' : 'other';
  setSession(SRC, src);
  return src;
}

export function funnel(step) {
  if (!STATS_ENABLED || !FUNNEL_STEPS.includes(step)) return;
  let seen;
  try { seen = new Set(JSON.parse(session(SEEN, '[]'))); } catch { seen = new Set(); }
  if (seen.has(step)) return;
  seen.add(step);
  setSession(SEEN, JSON.stringify([...seen]));
  const body = JSON.stringify({ step, src: visitSource() });
  try {
    if (navigator.sendBeacon) navigator.sendBeacon('/api/funnel', new Blob([body], { type: 'application/json' }));
    else fetch('/api/funnel', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true });
  } catch { /* best effort */ }
}
