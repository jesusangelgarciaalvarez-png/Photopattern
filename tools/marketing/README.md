# Material de promoción (pines y video)

Generan imágenes y video con el **mismo motor** de la página (el patrón que se ve es real).

```bash
node tools/marketing/make-pins.cjs marketing-output/pins     # 1000×1500, ES + EN, + textos para copiar
node tools/marketing/make-video.cjs marketing-output/video   # video vertical 15 s (MP4), ES + EN
```

- Los pines toman todos los diseños del catálogo (R2 + los originales) y crean `textos-es.txt` /
  `texts-en.txt` con título, descripción y enlace para Pinterest, Facebook e Instagram.
- `PINS_ONLY=guadalupe node tools/marketing/make-pins.cjs …` hace solo los diseños cuyo id coincide.
- El video usa por defecto el cachorro navideño; pasa otra imagen como 2.º argumento y, como 3.º,
  `pet` (mascota), `photo` (foto genérica) o `guadalupe` (versión 12 de diciembre).
- Necesita `ffmpeg` para el video. El código de descuento y las fechas están en `pin.html` y `video.html`.
- `node tools/marketing/make-examples.cjs` regenera las 3 imágenes de "Ejemplos reales" de la portada
  (`public/examples/`). Se hacen aquí una vez y no en el teléfono del visitante (lo congelaba).
