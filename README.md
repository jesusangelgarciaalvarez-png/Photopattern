# PhotoPattern (photopattern.org)

Convierte fotos en patrones imprimibles: **punto de cruz (hilos DMC reales)**,
**pintura por números** (con guía de mezcla) y **diamond painting**.
Todo se procesa en el navegador: **la foto nunca sale del dispositivo**.
Idiomas: inglés (por defecto), español y francés.

## Probarlo en tu computadora

Necesitas Node.js 20 o superior.

```bash
npm install        # instala todo (incluye el modelo para quitar fondos, ~220 MB)
npm run dev        # abre http://localhost:5173
npm run build      # genera la carpeta dist/ lista para publicar
npm run preview    # sirve dist/ en http://localhost:4173
npm run test:e2e   # prueba automática completa (escritorio + iPhone); antes: npm run build
```

Modo demo (simula el pago, sin cobrar): abre `http://localhost:5173/?demo=1`.

## Publicar en Cloudflare Pages

1. Entra a dash.cloudflare.com → **Workers & Pages** → **Create** → pestaña **Pages** →
   **Connect to Git**, y elige este repositorio de GitHub.
2. Configuración de build:
   - Framework preset: **None** (o Vite)
   - Build command: **`npm run build`**
   - Build output directory: **`dist`**
   - Variable de entorno: **`NODE_VERSION` = `22`**
   - (Opcional, solo para pruebas) `VITE_DEMO_MODE` = `true` activa el pago simulado para todos.
3. **Save and Deploy**. Cada cambio que se fusione en `main` se publica solo.
4. Dominio: en el proyecto de Pages → **Custom domains** → `photopattern.org`
   (y `www.photopattern.org`).

`public/_headers` ya configura caché y aislamiento entre orígenes (hace más
rápido el quitafondos). Las páginas `/privacy`, `/terms` y `/refund` funcionan
sin configuración extra.

## Catálogo de diseños listos

`src/lib/designs.js` contiene el catálogo:
- **Ilustraciones originales** dibujadas en código (Navidad, Día de Muertos, paisajes, animales, flores, amor).
- **Obras maestras de dominio público (CC0)**, imágenes en `public/designs/`. Todas vienen de colecciones
  de acceso abierto con licencia CC0 (uso comercial permitido, sin atribución obligatoria; igual las citamos):
  - Art Institute of Chicago: Monet *Sandvika, Norway*; Cropsey *Niagara Falls in Winter*; Symons *The Winter Sun*; Doughty *Landscape with Dog*.
  - Cleveland Museum of Art: Monet *Low Tide at Pourville*, *Gardener's House at Antibes*, *Spring Flowers*;
    Hart *Autumn Scene in the Adirondacks*; Cole *View of Schroon Mountain*; Benouville *Capri*;
    Gérôme *Lion on the Watch*; Bonheur *Stag Lying Down*, *Wild Boars in the Snow*; *Bird on a Flowering Branch*;
    Bosschaert *Flowers in a Glass*; Verelst *Flowers in a Vase*; Redon *Vase of Flowers*.

**Agregar un diseño nuevo:** añade una entrada con `id`, `theme` y `added: 'AAAA-MM-DD'` (fecha de publicación),
y su nombre en `designs.<id>` dentro de los 3 archivos de idioma. Durante 14 días aparece con la etiqueta "Nuevo"
y cuenta para el aviso "Nuevos diseños cada semana". Regla: solo diseños propios o de dominio público (CC0),
nunca personajes con licencia.

## Estadísticas del catálogo (calificación, populares y retiro automático) — preparado, apagado

Cuenta de forma **anónima** cuántas veces cada diseño se elige, se compra o recibe "me gusta". Solo guarda el
nombre del diseño y la fecha: nada de fotos, cookies ni IPs. Con eso:
- la pestaña **Populares** y la etiqueta 🔥 muestran lo que más se compra;
- un diseño con más de 90 días publicado y **sin compras en los últimos 90 días se oculta solo** (no se borra).

Para activarlo en Cloudflare:
1. `npx wrangler d1 create photopattern-stats` (crea la base de datos gratuita D1).
2. `npx wrangler d1 execute photopattern-stats --remote --file=functions/schema.sql`
3. En el proyecto de Pages → **Settings → Bindings → D1**: nombre de variable `DB` → base `photopattern-stats`.
4. Variable de entorno de build `VITE_STATS_ENABLED` = `true` y volver a desplegar.

Las funciones están en `functions/api/` (Cloudflare Pages Functions). Para probar en tu computadora:
`cp wrangler.example.toml wrangler.toml`, `npm run build`, aplicar el esquema con `--local` y
`npx wrangler pages dev dist`.

## Activar los cobros (falta)

Hoy solo existe el punto de integración (`src/lib/payment.js`): estado
"pagado", créditos (1 o 3), botón de desbloqueo y modo demo. Para cobrar de verdad:

1. Crear la cuenta de **Stripe** y dos productos: *Single Pattern* 4,99 USD y
   *3-Pattern Bundle* 11,99 USD (pago único).
2. Añadir dos **Cloudflare Pages Functions**:
   - `functions/api/checkout.js`: crea una sesión de Stripe Checkout y devuelve su URL.
   - `functions/api/verify.js`: al volver de Stripe (`?session_id=…`) confirma que
     se pagó y devuelve los créditos; solo entonces se llama a `grantCredits()`.
3. Guardar `STRIPE_SECRET_KEY` (y el webhook secret) como variables **secretas**
   en Cloudflare Pages, y poner `VITE_CHECKOUT_ENABLED=true`.
4. Revisar con un abogado las páginas legales (hoy son borradores).

Nota: los créditos se guardan en el navegador. Si más adelante quieres que el
cliente recupere compras en otro dispositivo, hará falta guardar las compras
por correo electrónico (Stripe lo permite).

## Enlaces de compra (afiliados) — preparado, apagado

`src/lib/shop.js` permite poner un enlace "Comprar" por cada hilo DMC, diamante
o pintura (por ejemplo, con tu código de afiliado). Mientras esté vacío, la
interfaz no muestra esos botones.

## Licencia del quitafondos ⚠️

`@imgly/background-removal` usa licencia **AGPL-3.0**. Antes de cobrar hay que
elegir una opción: publicar el código del sitio, comprar la licencia comercial
de IMG.LY o cambiar ese módulo (está aislado en `src/lib/backgroundRemoval.js`).

## Datos y créditos

- Colores DMC: 490 colores reales de hilo mouliné (código, nombre, RGB), de la
  tabla pública `palette/dmc.csv` de github.com/lindsaylandry/go-cross-stitch
  (basada en github.com/adrianj/CrossStitchCreator). Emparejamiento por
  CIEDE2000 (ΔE00) en CIELAB.
- Foto de ejemplo: "Chelsea" de Stefan van der Walt, CC0 (datos de ejemplo de scikit-image).
