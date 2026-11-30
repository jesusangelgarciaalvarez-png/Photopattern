# Catálogo automático: Gemini → R2 → PhotoPattern

## Modo automático (recomendado): cada lunes, sin hacer nada

Cada lunes, GitHub ejecuta `generate-gemini.mjs` en la nube (tu computadora puede estar apagada):

1. **Ideas:** Gemini propone diseños nuevos para la temporada que viene (los bordadores empiezan
   8–12 semanas antes), con título en inglés, español y francés, sin repetir los que ya existen.
2. **Imágenes:** Gemini (Nano Banana) genera cada imagen con un estilo pensado para patrones:
   sujeto claro y centrado, colores vivos, fondo sencillo, sin texto ni marcas.
3. **Control de calidad:** Gemini califica cada imagen del 1 al 10 como patrón de bordado. Si saca
   menos de 8, la vuelve a generar una vez; si vuelve a fallar, la descarta.
4. **Publicación:** se optimiza a WebP, se calcula la dificultad, se sube a R2 y se actualiza
   `catalog.json`. La web la muestra en unos minutos con la etiqueta "Nuevo", sin volver a desplegar.

### Activarlo (una sola vez)
1. **Llave de Gemini:** en https://aistudio.google.com entra a **Get API key → Create API key**.
   La generación de imágenes necesita tener la facturación activada en Google Cloud.
2. **Llaves de R2:** ver la sección 2 más abajo.
3. En GitHub, ve a **Settings → Secrets and variables → Actions → New repository secret** y crea:
   `GEMINI_API_KEY`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` y `R2_BUCKET`.
   Los secretos no se ven aunque el repositorio sea público.
4. (Opcional) En la pestaña **Variables** crea `WEEKLY_COUNT` (diseños por semana, 5 por defecto) y
   `MIN_QA_SCORE` (calificación mínima, 8 por defecto).
5. La tarea semanal empieza a funcionar cuando el código está en la rama `main` (al fusionar el PR).
   Para probarla en cualquier momento: **Actions → Weekly designs → Run workflow**.
   Las imágenes de cada semana quedan guardadas 30 días en esa misma página ("Artifacts").

**Costo aproximado:** unos 0.05–0.15 USD por imagen, más reintentos y la revisión de calidad,
que cuesta muy poco. Con 5 diseños por semana son unos **2–4 USD al mes**.
Verifica los precios actuales en ai.google.dev/pricing.

### Usar tu propia lista de ideas
Escribe tus ideas en un archivo como `prompts.example.json` y ejecuta
`node generate-gemini.mjs --from prompts.json`. Para probar sin subir nada, añade `--dry-run`.

---

## Buzón: sube imágenes y se publican solas

Para tus imágenes (por ejemplo, las que generes a mano en Gemini):
1. Abre https://github.com/jesusangelgarciaalvarez-png/Photopattern/upload/main/buzon
   (desde el celular o la computadora).
2. Arrastra las imágenes y pulsa **Commit changes**.
3. En unos minutos GitHub: pone título en EN/ES/FR y tema con Gemini, optimiza, sube a R2,
   actualiza el catálogo y **vacía el buzón**. Progreso: **Actions → Inbox designs**.

Para elegir el tema tú mismo, súbelas dentro de una subcarpeta: `buzon/animals/`, `buzon/christmas/`…
Usa los mismos secretos del modo automático. Mientras R2 no esté configurado, las imágenes se
quedan guardadas en el buzón sin perderse.

---

## Modo manual: tus propias imágenes desde Windows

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
#   package.json, sync-r2.mjs, generate-gemini.mjs, .env.example, .gitignore, catalog.example.json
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

## 7. Automatizar también en tu computadora (opcional)

Si prefieres que corra en tu PC en lugar de GitHub (por ejemplo, cada lunes a las 9:00), ejecuta en
PowerShell:

```powershell
schtasks /Create /TN "PhotoPattern semanal" /SC WEEKLY /D MON /ST 09:00 /TR "cmd /c cd /d C:\photopattern-catalog && node generate-gemini.mjs >> logs.txt 2>&1"
```

Y si solo quieres soltar imágenes en `raw\` y que se suban solas cada hora:

```powershell
schtasks /Create /TN "PhotoPattern sync" /SC HOURLY /TR "cmd /c cd /d C:\photopattern-catalog && node sync-r2.mjs >> logs.txt 2>&1"
```

## Catálogo grande de una sola vez (plan de 500)

`plans/launch-500.json` dice cuántos diseños queremos por categoría (Navidad 150,
animales 90, fe 40, invierno 40, flores 50, paisajes 50, amor 30, Día de Muertos 20,
estilo anime original 20, bebés 10). Cada corrida solo hace lo que falta, así
que se puede repetir hasta completar.

- En GitHub: pestaña **Actions → Bulk designs (Gemini) → Run workflow**
  (límite por corrida: 100). Repetir hasta que todo diga "complete".
- En tu computadora: `node generate-gemini.mjs --plan plans/launch-500.json --limit 100`

Cuando el catálogo propio llega a 100 diseños, la página deja de mostrar las
obras de museo automáticamente.

## Fondos (escenas) para el paso 2: plan de 200

`plans/backdrops-200.json` genera escenas **vacías** (sin personas ni animales,
con espacio al frente) donde el cliente pone a su mascota o familia: Navidad 45,
casa 35, jardín 30, playa 20, montaña 25, nieve 20, celebraciones 15, estudio 10.
Las categorías empiezan con `scene-`, así la página las muestra en el paso 2
("Más escenas") y no en el catálogo de diseños.

- GitHub: **Actions → Bulk designs (Gemini) → Run workflow**, en *plan* escribe
  `plans/backdrops-200.json` (límite 100 por corrida; repetir hasta completar).
- Computadora: `node generate-gemini.mjs --plan plans/backdrops-200.json --limit 100`
