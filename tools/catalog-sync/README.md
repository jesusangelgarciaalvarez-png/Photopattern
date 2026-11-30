# Catálogo en Cloudflare R2 (herramienta para tu computadora con Windows)

`sync-r2.mjs` toma tus imágenes de `raw\<categoria>\`, las convierte a WebP optimizado
(1600 px para el diseño y 480 px para la miniatura), calcula la dificultad, actualiza
`build\catalog\catalog.json` **sin borrar tus traducciones** y sube a R2 solo lo que cambió.
La web lee ese `catalog.json` y muestra tus diseños **primero** en el catálogo, junto a las
obras de museo.

## 1. Preparar (una sola vez)

Instala **Node.js 22 LTS** desde nodejs.org. Después, en **PowerShell**:

```powershell
mkdir C:\photopattern-catalog
cd C:\photopattern-catalog
# Copia aquí los archivos de esta carpeta del repositorio (tools\catalog-sync):
#   package.json, sync-r2.mjs, .env.example, .gitignore, catalog.example.json
npm install
mkdir raw\christmas, raw\animals, raw\landscapes, raw\valentines, raw\florals, raw\abstract
copy .env.example .env
notepad .env
```

Si empiezas desde cero sin copiar el `package.json`, esto es equivalente:
`npm init -y`, luego `npm pkg set type=module` y después `npm install sharp @aws-sdk/client-s3 dotenv`.

## 2. Llaves de R2 (`.env`)

En Cloudflare: **R2 → Manage R2 API Tokens → Create API token** con permiso
**Object Read & Write** y solo para tu bucket. Copia los valores al archivo `.env`.
**Nunca subas `.env` a GitHub** (el repositorio es público). El `.gitignore` ya lo excluye.

## 3. Uso diario

1. Guarda tus imágenes en `raw\<categoria>\` (JPG, PNG o WebP, ideal de 1200 px o más).
   El nombre del archivo se convierte en el título y en la dirección: `Lobo Gris.jpg` →
   `animals/lobo-gris.webp`.
2. Para probar sin subir nada: `node sync-r2.mjs --dry-run`
3. Para subir a R2: `node sync-r2.mjs` (o `--force` para rehacer y subir todo).
4. Para traducir los títulos, edita `build\catalog\catalog.json` (`title.en`, `title.es`, `title.fr`
   y las etiquetas de `categories`) y vuelve a ejecutar el comando. **Tus ediciones se conservan.**
   - Para fijar la dificultad a mano: pon `"level": "hard"` y `"levelLocked": true`.
   - Para ocultar un diseño sin borrarlo: pon `"hidden": true`.

Categorías que la web agrupa con sus pestañas: `christmas` y `winter` → "Navidad e invierno",
`florals` → "Flores", `animals`, `landscapes`, `japan`, `faith` y `muertos` (o `dia-de-muertos`).
Las demás categorías (`valentines`, `abstract`, `halloween`…) aparecen como **pestañas nuevas**
con la etiqueta en 3 idiomas que pongas en `categories`.

## 4. Publicar el bucket y conectarlo a la web

1. **R2 → tu bucket → Settings → Custom Domains → Connect domain** y pon `catalog.photopattern.org`
   (recomendado). La dirección `r2.dev` solo sirve para pruebas.
2. En **Cloudflare Pages → tu proyecto → Settings → Environment variables** agrega
   `VITE_CATALOG_URL` = `https://catalog.photopattern.org/catalog` y vuelve a desplegar.

## 5. CORS (obligatorio)

La web usa aislamiento de seguridad (necesario para que el quitafondos sea rápido), así que **sin
CORS las imágenes del bucket no cargan**. En **R2 → tu bucket → Settings → CORS Policy → Edit**
pega esto:

```json
[
  {
    "AllowedOrigins": [
      "https://photopattern.org",
      "https://www.photopattern.org",
      "http://localhost:5173",
      "http://localhost:4173"
    ],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 86400
  }
]
```

Si pruebas en la dirección de vista previa de Cloudflare Pages (`https://xxxx.photopattern.pages.dev`),
añádela también a `AllowedOrigins`. La web ya pide las imágenes con `crossOrigin="anonymous"`, que es
lo que permite usarlas en un `<canvas>`.

## 6. Derechos de las imágenes

Usa solo imágenes que puedas vender: hechas por ti, generadas con una IA cuyos términos permitan el
uso comercial (revisa los de Gemini/Imagen o la plataforma que uses), o de dominio público.
**Nunca** personajes con licencia (Disney, anime comercial, Pokémon, etc.) ni marcas.
