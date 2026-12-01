// Builds static, crawlable landing pages for search engines into dist/:
//   dist/<lang>/<slug>/index.html  (texts from src/i18n/<lang>.json → "seo")
// and rewrites dist/sitemap.xml with every page and its language alternates.
// Runs after `vite build` (see package.json "build").
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
const SITE = 'https://photopattern.org';
const LANGS = ['en', 'es', 'fr'];
const T = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(fs.readFileSync(path.join(ROOT, `src/i18n/${l}.json`), 'utf8')).seo]));
const IDS = Object.keys(T.en.pages);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const url = (lang, id) => `${SITE}/${lang}/${T[lang].pages[id].slug}/`;
const toolLink = (lang, p) => `/?lang=${lang}&type=${p.type}${p.design ? `&design=${p.design}` : ''}#create`;

function page(lang, id) {
  const s = T[lang], p = s.pages[id], c = s.common;
  const alternates = LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${url(l, id)}">`).join('\n  ') +
    `\n  <link rel="alternate" hreflang="x-default" href="${url('en', id)}">`;
  const faqLd = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
  const related = IDS.filter((x) => x !== id).map((x) => `<li><a href="/${lang}/${s.pages[x].slug}/">${esc(s.pages[x].h1)}</a></li>`).join('');
  const cta = (cls = '') => `<a class="btn ${cls}" href="${toolLink(lang, p)}">${esc(c.cta)} →</a>`;
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(p.title)}</title>
  <meta name="description" content="${esc(p.desc)}">
  <link rel="canonical" href="${url(lang, id)}">
  ${alternates}
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <meta property="og:type" content="article">
  <meta property="og:title" content="${esc(p.title)}">
  <meta property="og:description" content="${esc(p.desc)}">
  <meta property="og:url" content="${url(lang, id)}">
  <meta property="og:image" content="${SITE}${p.img}">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">${JSON.stringify(faqLd)}</script>
  <style>
    :root{--brand:#C4543C;--ink:#1f2328;--muted:#6b6259;--paper:#FBF7F1;--line:#e8e0d4;--sage:#6f8b6a}
    *{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:var(--ink);background:var(--paper);line-height:1.6}
    a{color:var(--brand)}header,main,footer{max-width:960px;margin:0 auto;padding:0 16px}
    header{display:flex;align-items:center;justify-content:space-between;padding-top:16px;padding-bottom:16px;gap:12px;flex-wrap:wrap}
    .logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:20px;color:var(--ink);text-decoration:none}.logo b{color:var(--brand)}
    .langs a{margin-left:10px;font-weight:600;text-decoration:none;color:var(--muted)}.langs a[aria-current]{color:var(--ink)}
    .hero{display:grid;gap:24px;align-items:center;padding:24px 0}@media(min-width:780px){.hero{grid-template-columns:1.1fr .9fr}}
    h1{font-family:Georgia,'Times New Roman',serif;font-size:clamp(30px,5vw,44px);line-height:1.12;margin:0 0 12px}
    .hero img{width:100%;border-radius:20px;box-shadow:0 10px 30px rgba(60,40,20,.2);aspect-ratio:1;object-fit:cover}
    .btn{display:inline-block;background:var(--brand);color:#fff;font-weight:700;padding:14px 26px;border-radius:999px;text-decoration:none;margin-top:8px}
    .note{font-size:14px;color:var(--muted);margin-top:8px}
    section{background:#fff;border:1px solid var(--line);border-radius:20px;padding:20px 22px;margin:18px 0}
    h2{font-size:22px;margin:0 0 10px}ol,ul{margin:0;padding-left:22px}li{margin:6px 0}
    details{border-top:1px solid var(--line);padding:10px 0}details summary{font-weight:600;cursor:pointer}
    .privacy{background:#eef3ec;border-color:#d5e2d1}
    footer{padding:24px 16px 40px;color:var(--muted);font-size:14px}
  </style>
</head>
<body>
  <header>
    <a class="logo" href="/?lang=${lang}"><svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#C4543C"/><g fill="#FBF7F1"><rect x="6" y="6" width="5" height="5" rx="1"/><rect x="13.5" y="6" width="5" height="5" rx="1" opacity=".55"/><rect x="21" y="6" width="5" height="5" rx="1"/><rect x="6" y="13.5" width="5" height="5" rx="1" opacity=".55"/><rect x="13.5" y="13.5" width="5" height="5" rx="1"/><rect x="21" y="13.5" width="5" height="5" rx="1" opacity=".55"/><rect x="6" y="21" width="5" height="5" rx="1"/><rect x="13.5" y="21" width="5" height="5" rx="1" opacity=".55"/><rect x="21" y="21" width="5" height="5" rx="1"/></g></svg><span>Photo<b>Pattern</b></span></a>
    <nav class="langs">${LANGS.map((l) => `<a href="/${l}/${T[l].pages[id].slug}/"${l === lang ? ' aria-current="page"' : ''}>${l.toUpperCase()}</a>`).join('')}</nav>
  </header>
  <main>
    <div class="hero">
      <div>
        <h1>${esc(p.h1)}</h1>
        <p>${esc(p.intro)}</p>
        ${cta()}
        <p class="note">${esc(c.ctaNote)}</p>
      </div>
      <img src="${p.img}" alt="${esc(p.h1)}" width="600" height="600" loading="eager">
    </div>
    <section><h2>${esc(c.stepsTitle)}</h2><ol>${c.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></section>
    <section><h2>${esc(c.whyTitle)}</h2><ul>${p.why.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
    <section class="privacy"><p>🔒 ${esc(c.privacy)}</p></section>
    <section><h2>${esc(c.faqTitle)}</h2>${p.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
    <p style="text-align:center">${cta()}</p>
    <section><h2>${esc(s.nav.related)}</h2><ul>${related}</ul></section>
  </main>
  <footer><a href="/?lang=${lang}">photopattern.org</a></footer>
</body>
</html>
`;
}

let n = 0;
for (const lang of LANGS) {
  for (const id of IDS) {
    const dir = path.join(DIST, lang, T[lang].pages[id].slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page(lang, id));
    n++;
  }
}

// Sitemap: home + legal + every landing page with hreflang alternates.
const base = ['/', '/privacy', '/terms', '/refund'].map((p) => `  <url><loc>${SITE}${p}</loc></url>`);
const landing = [];
for (const id of IDS) for (const lang of LANGS) {
  const alts = LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${url(l, id)}"/>`).join('\n');
  landing.push(`  <url>\n    <loc>${url(lang, id)}</loc>\n${alts}\n    <changefreq>monthly</changefreq>\n  </url>`);
}
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[...base, ...landing].join('\n')}
</urlset>
`);
console.log(`seo: ${n} landing pages + sitemap.xml`);
