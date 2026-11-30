import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/index.jsx';
import { DESIGNS, designToBlob, designThumb } from '../lib/designs.js';
import { buildGridPattern } from '../lib/quantize.js';
import { buildPbn } from '../lib/pbn.js';
import { renderRealistic } from '../lib/realistic.js';
import { blobToCanvas } from '../lib/storage.js';
import { vivid } from '../lib/enhance.js';
import { Spinner } from './ui.jsx';
import { pickDesign } from './DesignCatalog.jsx';

// Real output of the engine, generated in the visitor's browser.
const EXAMPLES = [
  { design: 'fox-forest', type: 'cross' },
  { design: 'mountain-cabin-river', type: 'pbn' },
  { design: 'snowy-christmas-village', type: 'diamond' },
];

function squareCrop(c) {
  const s = Math.min(c.width, c.height);
  const out = document.createElement('canvas');
  out.width = out.height = Math.min(600, s);
  out.getContext('2d').drawImage(c, (c.width - s) / 2, (c.height - s) / 2, s, s, 0, 0, out.width, out.height);
  return out;
}

function Example({ ex, t }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);
  const d = DESIGNS.find((x) => x.id === ex.design);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const src = squareCrop(await blobToCanvas(await designToBlob(d)));
      if (cancelled) return;
      await new Promise((r) => setTimeout(r, 30));
      const pattern = ex.type === 'pbn'
        ? buildPbn(vivid(src), 320, 320, 25, 'rect', 'balanced')
        : buildGridPattern(vivid(src), 160, 160, 60, 'rect', 'photo');
      const img = renderRealistic(pattern, ex.type, ex.type === 'pbn' ? 2 : 4);
      const c = ref.current;
      if (!c || cancelled) return;
      c.width = img.width; c.height = img.height;
      c.getContext('2d').drawImage(img, 0, 0);
      setReady(true);
    })().catch(() => {});
    return () => { cancelled = true; };
  }, [d, ex.type]);
  return (
    <figure className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <button type="button" className="relative block w-full" onClick={() => pickDesign(d)} aria-label={`${t('catalog.use')}: ${t(`designs.${d.id}`)}`}>
        <canvas ref={ref} className="block aspect-square h-auto w-full bg-paper" />
        {!ready && <div className="absolute inset-0 grid place-items-center"><Spinner className="h-7 w-7 text-brand" /></div>}
        <img src={designThumb(d)} alt="" className="absolute bottom-3 left-3 h-16 w-16 rounded-lg border-2 border-white object-cover shadow-md" />
      </button>
      <figcaption className="px-4 py-3">
        <p className="font-semibold">{t(`settings.types.${ex.type}.name`)}</p>
        <p className="text-sm text-muted">{t(`designs.${d.id}`)}</p>
      </figcaption>
    </figure>
  );
}

export default function ExamplesSection() {
  const { t } = useI18n();
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setVisible(true); io.disconnect(); } }, { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <section id="examples" ref={ref} className="scroll-mt-24 border-t border-line bg-paper py-14">
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="text-center font-display text-3xl font-semibold">{t('examples.title')}</h2>
        <p className="mt-2 text-center text-muted">{t('examples.subtitle')}</p>
        <div className="mt-8 grid gap-5 sm:grid-cols-3">
          {visible ? EXAMPLES.map((ex) => <Example key={ex.design} ex={ex} t={t} />) : <p className="text-center text-sm text-muted sm:col-span-3">{t('examples.generating')}</p>}
        </div>
      </div>
    </section>
  );
}
