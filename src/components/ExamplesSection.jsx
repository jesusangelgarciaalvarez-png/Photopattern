import { useI18n } from '../i18n/index.jsx';
import { DESIGNS, designThumb } from '../lib/designs.js';
import { pickDesign } from './DesignCatalog.jsx';

// Real output of our engine for 3 catalog designs. The images are rendered
// once with tools/marketing/make-examples.cjs (public/examples/) instead of in
// every visitor's browser: doing it live froze slow phones for ~5 s right when
// people scrolled down towards the prices.
const EXAMPLES = [
  { design: 'fox-forest', type: 'cross' },
  { design: 'swans-heart-sunset', type: 'pbn' },
  { design: 'snowy-christmas-village', type: 'diamond' },
];

function Example({ ex, t }) {
  const d = DESIGNS.find((x) => x.id === ex.design);
  return (
    <figure className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <button type="button" className="relative block w-full" onClick={() => pickDesign(d)} aria-label={`${t('catalog.use')}: ${t(`designs.${d.id}`)}`}>
        <img
          src={`/examples/${ex.design}-${ex.type}.webp`}
          alt={`${t(`settings.types.${ex.type}.name`)}: ${t(`designs.${d.id}`)}`}
          width="640"
          height="640"
          loading="lazy"
          decoding="async"
          className="block aspect-square h-auto w-full bg-paper"
        />
        <img src={designThumb(d)} alt="" loading="lazy" className="absolute bottom-3 left-3 h-16 w-16 rounded-lg border-2 border-white object-cover shadow-md" />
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
  return (
    <section id="examples" className="scroll-mt-24 border-t border-line bg-paper py-14">
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="text-center font-display text-3xl font-semibold">{t('examples.title')}</h2>
        <p className="mt-2 text-center text-muted">{t('examples.subtitle')}</p>
        <div className="mt-8 grid gap-5 sm:grid-cols-3" data-testid="examples-grid">
          {EXAMPLES.map((ex) => <Example key={ex.design} ex={ex} t={t} />)}
        </div>
      </div>
    </section>
  );
}
