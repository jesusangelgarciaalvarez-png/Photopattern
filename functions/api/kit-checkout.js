// POST /api/kit-checkout (multipart: kit, country, lang, orient, print[, box]) -> {url}
// Physical kit order. Only here, and only after the customer ticks the consent
// box, the prepared kit image leaves the device: it is stored privately in R2
// (binding KITS) so the owner can order the kit from the print partner, and it
// is deleted 60 days later. Off unless STRIPE_SECRET_KEY, KITS and DB exist.
// Prices must match src/lib/kits.js.
// --- Stripe helper (kept inline: Pages turns every file here into a route) ---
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

const PRICES = {
  diamond: { MX: ['mxn', 39900], CA: ['cad', 2999], US: ['usd', 2199] },
  pbn: { CA: ['cad', 3499], US: ['usd', 2499] },
};
const NAMES = {
  diamond: { en: 'Diamond painting kit 12×16 in (30×40 cm) – shipping included', es: 'Kit de diamond painting 30×40 cm – envío incluido', fr: 'Kit de broderie diamant 30×40 cm – livraison incluse' },
  pbn: { en: 'Paint by numbers kit 16×20 in (40×50 cm) – shipping included', es: 'Kit de pintura por números 40×50 cm – envío incluido', fr: 'Kit de peinture par numéros 40×50 cm – livraison incluse' },
};
const LOCALES = { en: 'en', es: 'es', fr: 'fr' };
const MAX_BYTES = 15 * 1024 * 1024;

function orderId() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const r = crypto.getRandomValues(new Uint8Array(8));
  return 'PP-' + Array.from(r, (b) => abc[b % abc.length]).join('');
}

const isJpeg = async (file) => {
  const b = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
};

// Unpaid orders are removed after 2 days; every image is deleted after 60 days.
async function cleanup(env) {
  const { results } = await env.DB.prepare(
    `SELECT id FROM kit_orders WHERE files_deleted = 0 AND ((status = 'new' AND created < datetime('now', '-2 day')) OR created < datetime('now', '-60 day')) LIMIT 50`,
  ).all();
  for (const r of results) {
    await env.KITS.delete([`orders/${r.id}/print.jpg`, `orders/${r.id}/box.jpg`]);
    await env.DB.prepare(`UPDATE kit_orders SET files_deleted = 1 WHERE id = ?1`).bind(r.id).run();
  }
  await env.DB.prepare(`DELETE FROM kit_orders WHERE status = 'new' AND files_deleted = 1`).run();
}

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.STRIPE_SECRET_KEY || !env.KITS || !env.DB) return json({ error: 'not_configured' }, 503);
  let fd;
  try { fd = await request.formData(); } catch { return json({ error: 'bad_request' }, 400); }
  const kit = String(fd.get('kit') || '');
  const country = String(fd.get('country') || '');
  const lang = LOCALES[String(fd.get('lang') || '')] ? String(fd.get('lang')) : 'en';
  const orient = fd.get('orient') === 'h' ? 'h' : 'v';
  const price = PRICES[kit]?.[country];
  const print = fd.get('print');
  const box = fd.get('box');
  if (!price || !(print instanceof File) || print.size > MAX_BYTES || !(await isJpeg(print))) return json({ error: 'bad_request' }, 400);
  if (kit === 'pbn' && (!(box instanceof File) || box.size > MAX_BYTES || !(await isJpeg(box)))) return json({ error: 'bad_request' }, 400);

  const id = orderId();
  const origin = new URL(request.url).origin;
  try {
    await env.KITS.put(`orders/${id}/print.jpg`, await print.arrayBuffer(), { httpMetadata: { contentType: 'image/jpeg' } });
    if (kit === 'pbn') await env.KITS.put(`orders/${id}/box.jpg`, await box.arrayBuffer(), { httpMetadata: { contentType: 'image/jpeg' } });
    await env.DB.prepare(
      `INSERT INTO kit_orders (id, created, kit, country, orient, lang, status) VALUES (?1, datetime('now'), ?2, ?3, ?4, ?5, 'new')`,
    ).bind(id, kit, country, orient, lang).run();
    const session = await stripe(env, 'POST', 'checkout/sessions', {
      mode: 'payment',
      locale: lang,
      client_reference_id: id,
      line_items: { 0: { quantity: 1, price_data: { currency: price[0], unit_amount: price[1], product_data: { name: NAMES[kit][lang] } } } },
      shipping_address_collection: { allowed_countries: { 0: country } },
      phone_number_collection: { enabled: 'true' },
      metadata: { kit_order: id, kit },
      payment_intent_data: { metadata: { kit_order: id, kit } },
      success_url: `${origin}/?kit_order=${id}#create`,
      cancel_url: `${origin}/?kit_cancel=1#create`,
    });
    await env.DB.prepare(`UPDATE kit_orders SET session_id = ?1 WHERE id = ?2`).bind(session.id, id).run();
    if (waitUntil) waitUntil(cleanup(env).catch(() => {}));
    return json({ url: session.url });
  } catch (e) {
    console.error('kit-checkout', e.message);
    return json({ error: 'server_error' }, 502);
  }
}
