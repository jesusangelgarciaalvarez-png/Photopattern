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
  - ⚠️ `@imgly/background-removal` is **AGPL-3.0**. Before charging money,
    either publish the frontend source, buy IMG.LY's commercial license, or
    swap the module in `src/lib/backgroundRemoval.js` (it is isolated there
    on purpose).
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
   uploads, analytics that capture images, or server-side processing.
2. **i18n:** English is the default; Spanish and French are complete.
   Every new user-facing string is born in all three files at once:
   `src/i18n/en.json`, `es.json`, `fr.json` (UI, backdrop names, PDF texts,
   legal pages). Preference is stored in `localStorage` (`pp_lang`).
3. **Quality goal 10/10** for functionality and ease of use. Before saying
   "done": `npm run build` with no errors and visually verify with Playwright
   on **desktop and phone (iPhone)** – full 4-step flow with the sample photo,
   download the PDF and check its pages. Send screenshots to the owner.
4. Work on a branch and open a Pull Request; never commit straight to `main`.

## Payments (not live yet)

`src/lib/payment.js` is the only integration point (`isPaid`, credits,
`startCheckout`). Demo mode: `VITE_DEMO_MODE=true` at build time or `?demo=1`
in the URL simulates a successful checkout. Real Stripe is **not** connected;
see README "Activating payments" for what's missing (a Cloudflare Pages
Function to create Checkout Sessions + verify them, Stripe keys as env vars).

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
- `src/lib/` – `color.js` (Lab/ΔE), `quantize.js` (k-means + DMC mapping),
  `pbn.js` (paint-by-numbers regions), `backdrops.js` (procedural backdrop
  catalog), `symbols.js` (symbol shapes for canvas + PDF), `pdf.js`,
  `backgroundRemoval.js`, `payment.js`, `paint.js` (mixing guide).
