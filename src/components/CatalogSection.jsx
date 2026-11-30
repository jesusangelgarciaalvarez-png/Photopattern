import { useI18n } from '../i18n/index.jsx';
import DesignCatalog, { pickDesign } from './DesignCatalog.jsx';

export default function CatalogSection() {
  const { t } = useI18n();
  return (
    <section id="catalog" className="scroll-mt-24 border-t border-line bg-white py-14">
      <div className="mx-auto max-w-6xl px-4">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-bold tracking-wide text-brand uppercase">
            ✨ {t('catalog.weekly')}
          </span>
          <h2 className="mt-3 font-display text-3xl font-semibold">{t('catalog.title')}</h2>
          <p className="mx-auto mt-2 max-w-2xl text-muted">{t('catalog.subtitle')}</p>
        </div>
        <div className="mt-8">
          <DesignCatalog onPick={pickDesign} />
        </div>
      </div>
    </section>
  );
}
