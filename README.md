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

57 obras maestras de **dominio público (CC0)** de museos (Art Institute of Chicago, Cleveland Museum of Art
y The Metropolitan Museum of Art), con el **color restaurado** (se quita el barniz amarillento y se avivan
los colores) para que los patrones salgan vistosos. Temas: Navidad e invierno, Día de Muertos, Fe,
Japón y estilo anime, Paisajes, Animales y mascotas, y Flores.

- Datos y créditos (artista, obra, fecha, museo): `src/data/designs.json`. Los créditos se ven en cada tarjeta.
- **Dificultad** (Fácil / Intermedio / Avanzado) medida en cada imagen: colores realmente distintos,
  puntadas sueltas y cambios de color a la escala del patrón. Al elegir un diseño se preseleccionan
  tamaño, colores y facilidad acordes al nivel. Cada patrón generado muestra también su dificultad.
- Imágenes en `public/designs/` (cada una con su miniatura).
- **Agregar diseños nuevos:** ver `scripts/catalog/README.md`. Con la fecha `added`, aparecen 14 días
  como "Nuevo" y cuentan para el aviso "Nuevos diseños cada semana".
- Regla: solo dominio público CC0 o arte propio; nunca personajes con licencia (anime comercial, Disney, etc.).

## Catálogo propio en Cloudflare R2

Para tus imágenes propias (por ejemplo, generadas con IA) usa la herramienta de `tools/catalog-sync/`
(instrucciones en su README): convierte, traduce y sube a R2. La web las muestra primero en el
catálogo cuando en Cloudflare Pages existe la variable `VITE_CATALOG_URL`
(por ejemplo `https://catalog.photopattern.org/catalog`). Sin esa variable, el sitio funciona igual
con las obras de museo.

## Licencia

El sitio es software libre con licencia **GNU AGPL-3.0** (`LICENSE.md`), requisito del quitafondos.
El repositorio de GitHub debe ser **público** y el pie de página enlaza al código.
**Nunca subas llaves ni secretos al repositorio.**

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

**Contadores por paso (embudo):** con lo mismo se cuentan, de forma anónima, cuántas visitas llegan a
cada paso de la herramienta (entraron, subieron foto, vista previa, pulsaron pagar, pagaron), separando
las que vienen del anuncio de Facebook/Instagram (`fbclid` / `utm_source`). Solo paso + origen + fecha.
Para verlos: agrega en Pages el secreto `STATS_KEY` (una palabra secreta) y abre
`https://photopattern.org/api/funnel-report?key=TU_PALABRA`. Si la base ya existía, crea la tabla nueva
ejecutando otra vez `functions/schema.sql` (o pegándolo en la consola de D1).

Las funciones están en `functions/api/` (Cloudflare Pages Functions). Para probar en tu computadora:
`cp wrangler.example.toml wrangler.toml`, `npm run build`, aplicar el esquema con `--local` y
`npx wrangler pages dev dist`.

## Activar los cobros (Stripe) — programado, falta la llave

Ya está todo el código: `functions/api/checkout.js` crea el pago en Stripe
Checkout (4,99 USD o 11,99 USD, acepta cupones de descuento) y
`functions/api/verify.js` confirma con Stripe que se pagó antes de desbloquear.
Cada pago solo se puede canjear una vez. Los precios están en esos dos archivos
y en `src/lib/payment.js` (deben coincidir). Para encenderlo:

1. Crear la cuenta de **Stripe** y activarla (datos del negocio y cuenta bancaria).
2. En Stripe → *Developers → API keys*, copiar la **Secret key** (`sk_live_…`).
   Nunca pegarla en el chat ni en GitHub.
3. En Cloudflare → *Workers & Pages → photopattern → Settings → Variables and
   Secrets* (Production):
   - `STRIPE_SECRET_KEY` = la llave, tipo **Secret** (encriptada).
   - `VITE_CHECKOUT_ENABLED` = `true` (tipo texto).
4. *Deployments → Retry deployment* (o hacer merge de cualquier cambio) para que
   se publique con los cobros encendidos. Desde ese momento `?demo=1` deja de
   funcionar.
5. Probar primero con la llave de prueba (`sk_test_…`) y la tarjeta
   `4242 4242 4242 4242`; luego cambiar a la llave real.
6. Revisar con un abogado las páginas legales (hoy son borradores).

Nota: los créditos se guardan en el navegador. Si más adelante quieres que el
cliente recupere compras en otro dispositivo, hará falta guardar las compras
por correo electrónico (Stripe lo permite).

## Enlaces de compra (Amazon) — encendido

En la lista de materiales salen enlaces a Amazon del país del cliente (México,
EE. UU., España, Francia o Reino Unido): cada hilo o diamante DMC, las
pinturas base y el resto del material (tela Aida, agujas, bastidor, lienzo
adhesivo, cartulina, lienzo, papel de calcar, pinceles). Solo se abre una
búsqueda; nunca se envía la foto ni datos del cliente.

Para ganar comisión: darse de alta en **Amazon Afiliados** de cada país y poner
la etiqueta (tag) en Cloudflare Pages como variable de texto:
`VITE_AMAZON_TAG_MX`, `VITE_AMAZON_TAG_US`, `VITE_AMAZON_TAG_ES`,
`VITE_AMAZON_TAG_FR`, `VITE_AMAZON_TAG_UK`; luego *Retry deployment*. Con la
etiqueta puesta aparece automáticamente el aviso de afiliado. `VITE_SHOP=off`
oculta todos los enlaces.

## Datos y créditos

- Colores DMC: 490 colores reales de hilo mouliné (código, nombre, RGB), de la
  tabla pública `palette/dmc.csv` de github.com/lindsaylandry/go-cross-stitch
  (basada en github.com/adrianj/CrossStitchCreator). Emparejamiento por
  CIEDE2000 (ΔE00) en CIELAB.
- Foto de ejemplo: "Chelsea" de Stefan van der Walt, CC0 (datos de ejemplo de scikit-image).
