// Cloudflare Pages Function: GET /api/funnel-report?key=…
// Owner-only page with the anonymous step counters of the last 14 days.
// Protected by the Pages secret STATS_KEY (without it the page does not exist).
const ORDER = ['land', 'ad_cta_photo', 'ad_cta_design', 'photo_loaded', 'own_photo', 'sample_photo', 'design', 'background', 'settings', 'preview', 'sample_pdf', 'buy_single', 'buy_bundle', 'to_checkout', 'paid', 'kit_cross', 'kit_pbn', 'kit_diamond', 'kit_checkout', 'kit_paid'];
const LABEL = {
  land: 'Entraron a la página', ad_cta_photo: 'Tocaron "Subir foto" (portada anuncio)', ad_cta_design: 'Tocaron "Diseño listo" (portada anuncio)', photo_loaded: 'Cargaron una foto o diseño', own_photo: 'Subieron su foto', sample_photo: 'Usaron la foto de ejemplo', design: 'Eligieron un diseño',
  background: 'Paso 2 (fondo)', settings: 'Paso 3 (ajustes)', preview: 'Paso 4 (vista previa)',
  sample_pdf: 'Bajaron la muestra', buy_single: 'Pulsaron pagar 1', buy_bundle: 'Pulsaron pagar 3', to_checkout: 'Fueron a la pantalla de pago', paid: 'Pagaron',
  kit_cross: 'Quieren kit punto de cruz', kit_pbn: 'Quieren kit pintura por números', kit_diamond: 'Quieren kit diamantes', kit_checkout: 'Fueron a pagar un kit', kit_paid: 'Pagaron un kit',
};

export async function onRequestGet({ request, env }) {
  const key = new URL(request.url).searchParams.get('key') || '';
  if (!env.STATS_KEY || key !== env.STATS_KEY) return new Response('Not found', { status: 404 });
  if (!env.DB) return new Response('Statistics database (DB) is not connected.', { status: 503 });
  const { results } = await env.DB.prepare(
    `SELECT day, src, step, count FROM funnel_daily WHERE day >= date('now', '-14 day') ORDER BY day DESC`,
  ).all();
  const days = [...new Set(results.map((r) => r.day))];
  const get = (day, src, step) => results.filter((r) => (!day || r.day === day) && (!src || r.src === src) && r.step === step).reduce((a, r) => a + r.count, 0);
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const row = (label, cells) => `<tr><th>${esc(label)}</th>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
  const table = (src, title) => `<h2>${title}</h2><table><tr><th></th><th>Total 14 días</th>${days.map((d) => `<th>${d.slice(5)}</th>`).join('')}</tr>${ORDER.map((s) => row(LABEL[s], [get(null, src, s), ...days.map((d) => get(d, src, s))])).join('')}</table>`;
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>PhotoPattern · pasos</title>
<style>body{font:15px system-ui,sans-serif;margin:16px;color:#222}table{border-collapse:collapse;margin-bottom:24px}th,td{border:1px solid #ddd;padding:6px 10px;text-align:right}th:first-child{text-align:left}h2{font-size:17px}</style>
<h1>Cuántas visitas llegan a cada paso</h1><p>Conteos anónimos (sin fotos ni datos personales), una vez por visita.</p>
${table('ad', 'Desde el anuncio de Facebook/Instagram')}${table('google', 'Desde Google Ads')}${table('other', 'Otras visitas')}${table(null, 'Todas')}`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
