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
