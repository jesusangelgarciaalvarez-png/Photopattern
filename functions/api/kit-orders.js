// GET/POST /api/kit-orders?key=…  Owner-only page with the paid kit orders:
// image to upload to PrintKK, shipping address (read live from Stripe, not
// stored here), and a form to save the PrintKK order number, tracking and
// status. Protected by the Pages secret STATS_KEY.
async function stripeGet(env, path) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, { headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` } });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `stripe ${res.status}`);
  return data;
}

const STATUS = { paid: '🆕 Pagado – falta pedirlo en PrintKK', ordered: '🏭 Pedido en PrintKK', shipped: '🚚 Enviado', delivered: '✅ Entregado', problem: '⚠️ Problema' };
const KIT = { diamond: 'Diamantes 30×40 cm', pbn: 'Pintura por números 40×50 cm' };
const COUNTRY = { MX: '🇲🇽 México', CA: '🇨🇦 Canadá', US: '🇺🇸 EE. UU.' };
const product = (kit, orient) => (kit === 'diamond'
  ? 'DIY Diamond Painting no Frame (3:4) – 12"x16". Sube la imagen tal cual' + (orient === 'h' ? ' (ya viene girada; el cliente la cuelga horizontal).' : '.')
  : `Frameless Paint by Numbers Kit for Adults (${orient === 'h' ? 'Horizontal' : 'Vertical'}) – 16"x20". Parte A: imagen del lienzo. Parte B: imagen de la caja.`);

const MAIL = {
  es: (id, tr) => ({ s: `Tu kit PhotoPattern ${id} ya va en camino`, b: `¡Hola!\n\nTu kit ya fue enviado. Número de rastreo: ${tr}\n\nPuede tardar de 10 a 15 días hábiles en llegar. Si tienes cualquier duda, responde a este correo.\n\n¡Gracias por tu compra!\nPhotoPattern` }),
  en: (id, tr) => ({ s: `Your PhotoPattern kit ${id} is on its way`, b: `Hi!\n\nYour kit has shipped. Tracking number: ${tr}\n\nIt can take 10–15 business days to arrive. If you have any question, just reply to this email.\n\nThank you for your order!\nPhotoPattern` }),
  fr: (id, tr) => ({ s: `Votre kit PhotoPattern ${id} est en route`, b: `Bonjour !\n\nVotre kit a été expédié. Numéro de suivi : ${tr}\n\nLa livraison peut prendre 10 à 15 jours ouvrables. Pour toute question, répondez simplement à ce courriel.\n\nMerci pour votre commande !\nPhotoPattern` }),
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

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

function guard(request, env) {
  const key = new URL(request.url).searchParams.get('key') || '';
  if (!env.STATS_KEY || key !== env.STATS_KEY) return new Response('Not found', { status: 404 });
  if (!env.DB || !env.KITS || !env.STRIPE_SECRET_KEY) return new Response('Kits are not configured (DB, KITS, STRIPE_SECRET_KEY).', { status: 503 });
  return null;
}

export async function onRequestPost({ request, env }) {
  const bad = guard(request, env);
  if (bad) return bad;
  const f = await request.formData();
  const id = String(f.get('id') || '');
  const status = String(f.get('status') || '');
  if (!/^PP-[A-Z0-9]{6,12}$/.test(id) || !STATUS[status]) return new Response('Bad request', { status: 400 });
  await env.DB.prepare(`UPDATE kit_orders SET status = ?1, printkk = ?2, tracking = ?3, updated = datetime('now') WHERE id = ?4 AND status != 'new'`)
    .bind(status, String(f.get('printkk') || '').slice(0, 60), String(f.get('tracking') || '').slice(0, 80), id).run();
  return Response.redirect(new URL(request.url).toString() + `#${id}`, 303);
}

export async function onRequestGet({ request, env }) {
  const bad = guard(request, env);
  if (bad) return bad;
  const key = new URL(request.url).searchParams.get('key');
  await cleanup(env).catch(() => {});

  // Orders still marked "new": ask Stripe whether they were paid.
  const fresh = await env.DB.prepare(`SELECT id, session_id FROM kit_orders WHERE status = 'new' AND session_id IS NOT NULL`).all();
  for (const o of fresh.results) {
    try {
      const s = await stripeGet(env, `checkout/sessions/${o.session_id}`);
      if (s.payment_status === 'paid') await env.DB.prepare(`UPDATE kit_orders SET status = 'paid', updated = datetime('now') WHERE id = ?1`).bind(o.id).run();
    } catch { /* try again next time */ }
  }

  const { results } = await env.DB.prepare(`SELECT * FROM kit_orders WHERE status != 'new' ORDER BY created DESC LIMIT 40`).all();
  const cards = [];
  for (const o of results) {
    let s = null;
    try { s = await stripeGet(env, `checkout/sessions/${o.session_id}`); } catch { /* shown as unavailable */ }
    const cd = s?.customer_details || {};
    const sd = s?.shipping_details || s?.collected_information?.shipping_details || {};
    const a = sd.address || cd.address || {};
    const name = sd.name || cd.name || '';
    const addr = [name, a.line1, a.line2, [a.city, a.state, a.postal_code].filter(Boolean).join(', '), a.country, cd.phone].filter(Boolean).join('\n');
    const paid = s ? `${(s.amount_total / 100).toFixed(2)} ${String(s.currency).toUpperCase()}` : '—';
    const file = (f) => `/api/kit-file?key=${encodeURIComponent(key)}&id=${o.id}&f=${f}`;
    const imgs = o.files_deleted ? '<p class="muted">Imágenes borradas (más de 60 días).</p>'
      : `<div class="imgs"><a href="${file('print')}&dl=1"><img src="${file('print')}" alt=""><span>⬇ Imagen del lienzo</span></a>${o.kit === 'pbn' ? `<a href="${file('box')}&dl=1"><img src="${file('box')}" alt=""><span>⬇ Imagen de la caja</span></a>` : ''}</div>`;
    const m = o.tracking && cd.email ? (MAIL[o.lang] || MAIL.en)(o.id, o.tracking) : null;
    cards.push(`<section class="card" id="${o.id}">
<h2>${esc(o.id)} · ${KIT[o.kit] || esc(o.kit)} · ${COUNTRY[o.country] || esc(o.country)}</h2>
<p class="muted">${esc(o.created)} UTC · cobrado ${esc(paid)} · ${STATUS[o.status] || esc(o.status)}</p>
${imgs}
<p><b>En PrintKK:</b> ${esc(product(o.kit, o.orient))}</p>
<p><b>Enviar a:</b></p><pre>${esc(addr) || 'No disponible'}</pre>
<button type="button" onclick="navigator.clipboard.writeText(this.previousElementSibling.textContent).then(()=>{this.textContent='✓ Copiada'})">Copiar dirección</button>
${cd.email ? `<p>Correo del cliente: ${esc(cd.email)}</p>` : ''}
<form method="post"><input type="hidden" name="id" value="${esc(o.id)}">
<label>Estado <select name="status">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${k === o.status ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
<label>N.º de pedido PrintKK <input name="printkk" value="${esc(o.printkk)}"></label>
<label>N.º de rastreo <input name="tracking" value="${esc(o.tracking)}"></label>
<button>Guardar</button></form>
${m ? `<p><a class="btn" href="mailto:${encodeURIComponent(cd.email)}?subject=${encodeURIComponent(m.s)}&body=${encodeURIComponent(m.b)}">✉️ Avisar al cliente del envío</a></p>` : ''}
</section>`);
  }
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>PhotoPattern · pedidos de kits</title>
<style>body{font:15px system-ui,sans-serif;margin:16px;color:#222;max-width:860px}h1{font-size:22px}h2{font-size:17px;margin:0 0 4px}.card{border:1px solid #ddd;border-radius:12px;padding:14px;margin:14px 0}.muted{color:#666;font-size:13px}.imgs{display:flex;gap:12px;flex-wrap:wrap}.imgs a{display:flex;flex-direction:column;gap:4px;text-decoration:none;font-size:13px}.imgs img{max-height:160px;border:1px solid #ccc;border-radius:6px}pre{background:#f6f6f6;padding:8px;border-radius:6px;white-space:pre-wrap;margin:4px 0}form{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin-top:10px}label{display:flex;flex-direction:column;font-size:13px;gap:2px}input,select{font:inherit;padding:4px}button,.btn{font:inherit;padding:6px 12px;border-radius:8px;border:1px solid #999;background:#fff;cursor:pointer;color:#222;text-decoration:none;display:inline-block}</style>
<h1>Pedidos de kits</h1>
<p class="muted">Pasos: 1) descarga la imagen, 2) en PrintKK abre el producto indicado, «Start Design», sube la imagen, «Add to cart» (si sale el aviso, «Continue»), 3) Checkout con la dirección copiada y paga, 4) aquí guarda el n.º de pedido y, cuando PrintKK lo envíe, el rastreo y avisa al cliente. Las imágenes se borran solas a los 60 días.</p>
${cards.join('\n') || '<p>Todavía no hay pedidos pagados.</p>'}`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
