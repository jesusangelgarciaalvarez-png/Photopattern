// GET /api/verify?session_id=...&nonce=... -> {credits}
// Confirms with Stripe that the session is paid and belongs to the device that
// started it (nonce). Each payment can be redeemed once; a retry from the same
// device within 30 minutes is answered again (the device de-duplicates).
// --- Stripe helper (kept inline: Pages turns every file here into a route) ---
const PLANS = {
  single: { credits: 1, amount: 499 },
  bundle: { credits: 3, amount: 1199 },
};
const CURRENCY = 'usd';

function form(obj, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out);
    else out.append(key, String(v));
  }
  return out;
}

async function stripe(env, method, path, body) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
    },
    body: body ? form(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `stripe ${res.status}`);
  return data;
}

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
// --- end helper ---

const RETRY_MS = 30 * 60 * 1000;

export async function onRequestGet({ request, env }) {
  if (!env.STRIPE_SECRET_KEY) return json({ error: 'not_configured' }, 503);
  const u = new URL(request.url);
  const id = u.searchParams.get('session_id') || '';
  const nonce = u.searchParams.get('nonce') || '';
  if (!/^cs_[A-Za-z0-9_]{10,200}$/.test(id) || !/^[a-f0-9]{32}$/.test(nonce)) return json({ error: 'bad_request' }, 400);
  try {
    const s = await stripe(env, 'GET', `checkout/sessions/${id}`);
    if (s.client_reference_id !== nonce) return json({ error: 'not_yours' }, 403);
    if (s.payment_status !== 'paid') return json({ error: 'not_paid' }, 402);
    const plan = PLANS[s.metadata?.plan];
    if (!plan) return json({ error: 'bad_plan' }, 400);
    const piId = typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id;
    if (!piId) return json({ error: 'not_paid' }, 402);
    const pi = await stripe(env, 'GET', `payment_intents/${piId}`);
    const at = Number(pi.metadata?.pp_redeemed_at || 0);
    if (at && Date.now() - at > RETRY_MS) return json({ error: 'already_redeemed' }, 409);
    if (!at) await stripe(env, 'POST', `payment_intents/${piId}`, { metadata: { pp_redeemed_at: Date.now() } });
    return json({ credits: plan.credits, plan: s.metadata.plan });
  } catch (e) {
    console.error('verify', e.message);
    return json({ error: 'stripe_error' }, 502);
  }
}
