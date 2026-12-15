# PhotoPattern (photopattern.org)

A new, standalone B2C business, separate from any other project of the owner.
People upload a photo (pets, family portraits, memories) and get a printable
craft pattern:

- **Cross-stitch / embroidery** – grid with symbols, real DMC thread codes.
- **Paint by numbers** – numbered regions + palette with a mixing guide.
- **Diamond painting** – grid with symbols + DMC drill codes.

Output is a multi-page PDF (cover with reference image + legend, then grid
pages with join/overlap marks and row/column numbers every 10).

The owner speaks **Spanish** and is non-technical: talk to them in Spanish,
clearly, without jargon.

## Stack

- React 19 + Vite + Tailwind CSS v4 (`@tailwindcss/vite`), plain JS (no TS).
- Fully static site → `dist/`. No backend.
- `react-easy-crop` (crop/zoom), `jspdf` (PDF), `@imgly/background-removal`
  1.4.5 (in-browser background removal, ONNX/WASM). The model files come
  from the npm package `@imgly/background-removal-data` 1.4.5 and are copied
  into `dist/bg-model/` by `scripts/copy-bg-model.mjs` at build time, so they
  are served from our own domain (no third-party CDN). Keep both packages
  pinned to the same exact version.
  - `@imgly/background-removal` is **AGPL-3.0**. Owner's decision (2026-11-30):
    the whole site is licensed **AGPL-3.0** (`LICENSE.md`) and the GitHub repo
    is public; the footer links to the source. Keep the repo public and the
    footer link. Never commit secrets (the repo is public).
- DMC colors: `src/data/dmc.json` – 490 real DMC stranded-cotton colors
  `[code, name, r, g, b]`, from the public dataset in
  github.com/lindsaylandry/go-cross-stitch (`palette/dmc.csv`, itself based on
  github.com/adrianj/CrossStitchCreator). **Never invent codes.** Matching is
  CIEDE2000 (ΔE00) in CIELAB (`src/lib/color.js`).
- Sample photo `public/sample-cat.jpg` = "Chelsea" by Stefan van der Walt,
  CC0 (from scikit-image sample data).

## Hard rules

1. **Privacy:** all photo processing (crop, background removal, quantization,
   PDF) happens in the browser. **No photo ever leaves the device.** Never add
   uploads, analytics that capture images, or server-side processing. The only
   server calls allowed are anonymous catalog counters (design id + day),
   Cloudflare Web Analytics (cookieless visit counts, owner-approved
   2026-11-30, disclosed on /privacy) and, later, payments.
   **Only exception (owner-approved 2026-12-15): physical kit orders.** After
   the customer ticks the consent box, the prepared kit image (not the
   original photo) is uploaded to R2 so the owner can order the kit from
   PrintKK; it is deleted after 60 days. Disclosed on /privacy.
2. **i18n:** English is the default; Spanish and French are complete. First
   visit uses the browser language (es/fr/en) when supported, `?lang=` wins,
   then the saved choice.
   Every new user-facing string is born in all three files at once:
   `src/i18n/en.json`, `es.json`, `fr.json` (UI, backdrop names, PDF texts,
   legal pages). Preference is stored in `localStorage` (`pp_lang`).
3. **Quality goal 10/10** for functionality and ease of use. Before saying
   "done": `npm run build` with no errors and visually verify with Playwright
   on **desktop and phone (iPhone)** – full 4-step flow with the sample photo,
   download the PDF and check its pages. Send screenshots to the owner.
4. Work on a branch and open a Pull Request; never commit straight to `main`.

## Payments (Stripe, code ready – off until keys are set)

`src/lib/payment.js` (`startCheckout`, `completeCheckout`, credits, `isPaid`) +
`functions/api/checkout.js` / `verify.js` (Stripe REST, no SDK; helper inlined
in each file because every file under `functions/` becomes a route). Turned on
by `STRIPE_SECRET_KEY` (Pages secret) + `VITE_CHECKOUT_ENABLED=true` (build
var). Verify checks the device nonce and redeems each PaymentIntent once
(metadata `pp_redeemed_at`, 30-min same-device retry window). Prices must match
in both function files and `PLANS`. Demo: `VITE_DEMO_MODE=true` or `?demo=1`
(ignored once checkout is enabled). Never commit keys.

## Physical kits (code ready – off until switched on)

Made and shipped by PrintKK (print-on-demand, DDP, blind shipping), ordered by
the owner by hand from the admin page. One size per kit for constant quality:
diamond painting 30×40 cm (PrintKK "DIY Diamond Painting no Frame (3:4)"
12"x16", ships MX/CA/US) and paint by numbers 40×50 cm ("Frameless Paint by
Numbers Kit for Adults (Vertical|Horizontal)" 16"x20", CA/US only – paints
can't ship to Mexico). Cross-stitch keeps only the "I want the kit" vote.
- `src/lib/kits.js` (sizes, prices = cost × 1.6, `prepareKitImages` → print
  file at PrintKK's recommended pixels, box lid image for PBN, low-res guard)
  + `src/components/KitOffer.jsx` (step 4). Prices must match
  `functions/api/kit-checkout.js`.
- `functions/api/kit-checkout.js` (R2 upload + D1 row + Stripe Checkout with
  shipping address), `kit-orders.js` (owner page `?key=STATS_KEY`: images,
  address from Stripe, PrintKK product, status/tracking, mailto to customer),
  `kit-file.js`. Table `kit_orders` in `functions/schema.sql`.
- Switch on: R2 bucket bound as `KITS` (private, no public access), run the
  `kit_orders` SQL in D1, build var `VITE_KITS_ENABLED=true`. Demo mode shows
  the offer without uploading anything.

## Commands

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # -> dist/ (includes dist/bg-model/)
npm run preview    # serve dist/ on http://localhost:4173
npm run test:e2e   # Playwright flow (desktop + iPhone), needs `npm run build` first
```

## Deploy (Cloudflare Pages)

Connect the GitHub repo in Cloudflare Pages → Framework preset: None (or Vite),
Build command `npm run build`, Build output directory `dist`, env var
`NODE_VERSION=22`. `public/_headers` sets caching and cross-origin isolation
(faster multi-threaded background removal). SPA routes (`/privacy`, `/terms`,
`/refund`) work because Pages falls back to `index.html` when no `404.html`
exists.

## Layout

- `src/components/` – Header, Hero, Tool (stepper) + `steps/`, Pricing, FAQ,
  Footer, LegalPage.
- `src/components/` also: DesignCatalog + CatalogSection (ready-made designs),
  WhySection, ExamplesSection (3 real engine outputs pre-rendered to
  `public/examples/` by `tools/marketing/make-examples.cjs`; never generate
  them live – it froze slow phones while scrolling to the prices).
- `src/lib/` – `color.js` (Lab/ΔE), `quantize.js` (weighted k-means + DMC
  mapping, ease presets, confetti cleanup), `pbn.js` (paint-by-numbers regions),
  `backdrops.js` (procedural backdrops incl. seasonal), `symbols.js` (symbols for
  canvas + PDF), `pdf.js` (gift page, cover, legend with checkboxes, grid/PBN
  pages, large print), `layout.js` (page planning, sizes), `materials.js`
  (skeins, drills, fabric to buy), `realistic.js` ("how it will look" + share
  image), `edits.js` (replace/merge colors), `designs.js` (catalog),
  `catalogStats.js` (anonymous stats, popular, retire after 90 days without
  purchases), `storage.js` (IndexedDB autosave – device only), `pattern.worker.js` (base pattern built in a Web Worker, fallback on the page; engine canvases via `canvas.js` so they work in workers),
  `backgroundRemoval.js`, `payment.js`, `price.js` (≈ MXN hint for Mexican visitors, `VITE_MXN_PER_USD`), `paint.js` (mixing guide), `shop.js`
  (Amazon search links per country for threads/drills/paints + kit; affiliate
  tags via `VITE_AMAZON_TAG_US|MX|ES|FR|UK`, `VITE_SHOP=off` hides).
- `tools/catalog-sync/` – `generate-gemini.mjs` (weekly, via
  `.github/workflows/weekly-designs.yml`: seasonal ideas → Gemini images → QA
  score ≥8 → R2), `process-inbox.mjs` (images pushed to `buzon/` → titles
  EN/ES/FR + category via Gemini → R2; `.github/workflows/inbox-designs.yml`
  then empties `buzon/`) and `sync-r2.mjs` (images → WebP → R2 + multilingual
  `catalog.json`); the site merges it when `VITE_CATALOG_URL` is set
  (`loadRemoteCatalog` / `useDesigns` in `src/lib/designs.js`). R2 needs CORS
  (site uses COEP require-corp).
- `functions/api/` – Cloudflare Pages Functions for catalog stats (D1 binding
  `DB`); off unless `VITE_STATS_ENABLED=true`. Same switch: anonymous funnel
  counters (`src/lib/funnel.js` → `/api/funnel`, step + source ad/google/other + day,
  incl. `kit_<type>` = "I'd buy the physical kit" votes from `KitInterest` in step 4,
  once per tab via sessionStorage) and owner report `/api/funnel-report?key=`
  (Pages secret `STATS_KEY`). Disclosed on /privacy.
- Ad landing: visits from the Facebook/Instagram ad (`fbclid`/`utm_source`, or
  `?promo=pet`) get `AdHero` in `Hero.jsx` (pet promise + one big button that
  opens the photo picker via `src/lib/events.js`); everyone else the normal hero.

## Catalog rules

- Only public-domain **CC0** museum images (AIC / Cleveland / Met open access)
  or artwork we own; never licensed characters (commercial anime, Disney…).
  Credits live in `src/data/designs.json` and are shown on each card.
- Images are color-restored with `scripts/catalog/enhance.py`; difficulty
  (`easy|medium|hard`) from `scripts/catalog/difficulty.py`. Picking a design
  pre-selects settings via `LEVEL_SETTINGS` (`src/lib/designs.js`).
- New designs: add with an `added` date (shown as "New" for 14 days; feeds the
  weekly banner). Names in all 3 languages under `designs.<id>`.
- Statistics are anonymous counters of design id + day only. Never send photos
  or personal data.
