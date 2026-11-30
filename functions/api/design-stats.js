// Cloudflare Pages Function: GET /api/design-stats
// Returns, per design, counts over the last 90 days and the date of the last
// purchase (used for "Popular" sorting and automatic retirement).
export async function onRequestGet({ env }) {
  if (!env.DB) return Response.json({ designs: {} }, { status: 503 });
  const { results } = await env.DB.prepare(
    `SELECT design_id, event,
            SUM(CASE WHEN day >= date('now', '-90 day') THEN count ELSE 0 END) AS recent,
            SUM(count) AS total,
            MAX(CASE WHEN event = 'purchase' AND count > 0 THEN day END) AS last_purchase
       FROM design_daily GROUP BY design_id, event`,
  ).all();
  const designs = {};
  for (const r of results) {
    const d = (designs[r.design_id] ||= {});
    d[r.event] = r.event === 'like' ? Math.max(0, r.total) : r.recent;
    if (r.last_purchase) d.lastPurchase = r.last_purchase;
  }
  return Response.json({ designs }, { headers: { 'Cache-Control': 'public, max-age=600' } });
}
