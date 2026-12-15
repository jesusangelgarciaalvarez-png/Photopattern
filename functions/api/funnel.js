// Cloudflare Pages Function: POST /api/funnel  { step, src }
// Anonymous daily counters of how many visits reach each step of the tool.
// No IP addresses, cookies or personal data are stored.
const STEPS = new Set(['land', 'ad_cta_photo', 'ad_cta_design', 'photo_loaded', 'own_photo', 'sample_photo', 'design', 'background', 'settings', 'preview', 'sample_pdf', 'buy_single', 'buy_bundle', 'to_checkout', 'paid', 'kit_cross', 'kit_pbn', 'kit_diamond', 'kit_checkout', 'kit_paid']);
const SOURCES = new Set(['ad', 'google', 'other']);

export async function onRequestPost({ request, env }) {
  if (!env.DB) return new Response('stats disabled', { status: 503 });
  let body;
  try { body = await request.json(); } catch { return new Response('bad json', { status: 400 }); }
  const step = String(body?.step || '');
  const src = String(body?.src || '');
  if (!STEPS.has(step) || !SOURCES.has(src)) return new Response('bad request', { status: 400 });
  const day = new Date().toISOString().slice(0, 10);
  await env.DB.prepare(
    `INSERT INTO funnel_daily (day, src, step, count) VALUES (?1, ?2, ?3, 1)
     ON CONFLICT (day, src, step) DO UPDATE SET count = count + 1`,
  ).bind(day, src, step).run();
  return new Response(null, { status: 204 });
}
