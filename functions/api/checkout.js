// POST /api/checkout {plan, nonce, lang, name} -> {url}
// Creates a Stripe Checkout Session. Nothing about the photo is sent: only
// the plan and a random nonce generated on the buyer's device.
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

const LOCALES = { en: 'en', es: 'es', fr: 'fr' };

export async function onRequestPost({ request, env }) {
  if (!env.STRIPE_SECRET_KEY) return json({ error: 'not_configured' }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_request' }, 400); }
  const plan = PLANS[body?.plan];
  const nonce = String(body?.nonce || '');
  if (!plan || !/^[a-f0-9]{32}$/.test(nonce)) return json({ error: 'bad_request' }, 400);
  const origin = new URL(request.url).origin;
  const name = String(body?.name || '').slice(0, 120) || (body.plan === 'bundle' ? 'PhotoPattern – 3 patterns' : 'PhotoPattern – 1 pattern');
  try {
    const session = await stripe(env, 'POST', 'checkout/sessions', {
      mode: 'payment',
      locale: LOCALES[body?.lang] || 'auto',
      client_reference_id: nonce,
      allow_promotion_codes: 'true',
      line_items: { 0: { quantity: 1, price_data: { currency: CURRENCY, unit_amount: plan.amount, product_data: { name } } } },
      metadata: { plan: body.plan },
      payment_intent_data: { metadata: { plan: body.plan } },
      success_url: `${origin}/?session_id={CHECKOUT_SESSION_ID}#create`,
      cancel_url: `${origin}/?checkout=cancel#create`,
    });
    return json({ url: session.url });
  } catch (e) {
    console.error('checkout', e.message);
    return json({ error: 'stripe_error' }, 502);
  }
}
