// GET /api/kit-file?key=…&id=PP-…&f=print|box[&dl=1]  Owner-only: a kit
// order's prepared image, to upload to the print partner.
export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams;
  if (!env.STATS_KEY || q.get('key') !== env.STATS_KEY || !env.KITS) return new Response('Not found', { status: 404 });
  const id = q.get('id') || '';
  const f = q.get('f') === 'box' ? 'box' : 'print';
  if (!/^PP-[A-Z0-9]{6,12}$/.test(id)) return new Response('Not found', { status: 404 });
  const obj = await env.KITS.get(`orders/${id}/${f}.jpg`);
  if (!obj) return new Response('Not found', { status: 404 });
  const headers = { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' };
  if (q.get('dl')) headers['Content-Disposition'] = `attachment; filename="${id}-${f === 'box' ? 'caja' : 'lienzo'}.jpg"`;
  return new Response(obj.body, { headers });
}
