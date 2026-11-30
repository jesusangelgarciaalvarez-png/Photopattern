// Cloudflare Pages Function: POST /api/design-event  { id, event }
// Stores anonymous daily counters per design in D1 (binding "DB").
// No IP addresses, cookies or personal data are stored.
const EVENTS = new Set(['select', 'purchase', 'like', 'unlike']);

export async function onRequestPost({ request, env }) {
  if (!env.DB) return new Response('stats disabled', { status: 503 });
  let body;
  try { body = await request.json(); } catch { return new Response('bad json', { status: 400 }); }
  const id = String(body?.id || '');
  const event = String(body?.event || '');
  if (!/^[a-z0-9-]{2,90}$/.test(id) || !EVENTS.has(event)) return new Response('bad request', { status: 400 });
  const day = new Date().toISOString().slice(0, 10);
  const delta = event === 'unlike' ? -1 : 1;
  const name = event === 'unlike' ? 'like' : event;
  await env.DB.prepare(
    `INSERT INTO design_daily (design_id, day, event, count) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT (design_id, day, event) DO UPDATE SET count = count + ?4`,
  ).bind(id, day, name, delta).run();
  return new Response(null, { status: 204 });
}
