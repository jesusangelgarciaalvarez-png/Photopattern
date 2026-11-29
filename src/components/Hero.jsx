import { useI18n } from '../i18n/index.jsx';
import Tool from './Tool.jsx';

export default function Hero() {
  const { t } = useI18n();
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-brand-soft/70 to-transparent" />
      <div className="relative mx-auto max-w-6xl px-4 pt-8 pb-6 text-center sm:pt-12">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand sm:text-sm">{t('hero.eyebrow')}</p>
        <h1 className="mx-auto mt-3 max-w-3xl font-display text-3xl leading-tight font-semibold sm:text-5xl">{t('hero.title')}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-muted sm:text-lg">{t('hero.subtitle')}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-3 py-1 font-medium text-sage">
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M10 1.5 3 4.5v5c0 4.2 3 7.8 7 9 4-1.2 7-4.8 7-9v-5l-7-3Zm-1 12-3.5-3.5 1.4-1.4L9 10.7l4.1-4.1 1.4 1.4L9 13.5Z" /></svg>
            {t('hero.privacy')}
          </span>
          {t('hero.points').map((p) => (
            <span key={p} className="inline-flex items-center gap-1.5 text-muted">
              <span className="text-brand" aria-hidden="true">✓</span>{p}
            </span>
          ))}
        </div>
      </div>
      <div id="create" className="relative mx-auto max-w-6xl scroll-mt-24 px-3 pb-14 sm:px-4">
        <Tool />
      </div>
    </section>
  );
}
