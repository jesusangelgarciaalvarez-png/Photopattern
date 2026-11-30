# Adding catalog designs

Only public-domain **CC0** images (museum open-access APIs: Art Institute of
Chicago `is_public_domain=true`, Cleveland Museum of Art `cc0`, The Met
`isPublicDomain=true`) or artwork we own. Never licensed characters.

1. Save the image as `<id>.jpg` (≥1200 px, margins/mounts trimmed) in a work folder.
2. Restore colors (removes yellowed varnish, adds vibrance) and make thumbnails:
   `python3 scripts/catalog/enhance.py <work> <out>` → copy `<out>/<id>.jpg` and
   `<id>-thumb.jpg` to `public/designs/`.
3. Difficulty: `python3 scripts/catalog/difficulty.py <out> ids.json difficulty.json`
   (levels are relative to the batch – compare with existing designs).
4. Add an entry to `src/data/designs.json` (id, theme, artist, title, date,
   museum, level, `added` = publish date) and the name in `designs.<id>` in
   `src/i18n/en.json`, `es.json`, `fr.json`.
5. `npm run build && npm run check:i18n`, then check the catalog visually.
