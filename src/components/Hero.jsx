import { useI18n } from '../i18n/index.jsx';
import Tool from './Tool.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';

export default function Hero() {
  const { t } = useI18n();
  return (
    <section className="relative overflow-clip">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-brand-soft/70 to-transparent" />
      <div className="relative mx-auto max-w-6xl px-4 pt-8 pb-6 text-center sm:pt-12">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand sm:text-sm">{t('hero.eyebrow')}</p>
        <h1 className="mx-auto mt-3 max-w-3xl font-display text-3xl leading-tight font-semibold sm:text-5xl">{t('hero.title')}</h1>
        <div className="mx-auto mt-5 flex items-center justify-center gap-2 sm:gap-4" data-testid="hero-before-after">
          <figure className="w-32 sm:w-44">
            <img src="/hero-before.webp" alt={t('hero.beforeAlt')} width="480" height="480" className="aspect-square w-full rounded-2xl object-cover shadow-md" />
            <figcaption className="mt-1.5 text-xs font-medium text-muted sm:text-sm">{t('hero.before')}</figcaption>
          </figure>
          <span className="pb-6 text-2xl text-brand" aria-hidden="true">→</span>
          <figure className="w-32 sm:w-44">
            <img src="/hero-after.webp" alt={t('hero.afterAlt')} width="480" height="480" className="aspect-square w-full rounded-2xl object-cover shadow-md ring-2 ring-brand/40" />
            <figcaption className="mt-1.5 text-xs font-semibold text-brand sm:text-sm">{t('hero.after')}</figcaption>
          </figure>
        </div>
        <p className="mx-auto mt-4 hidden max-w-2xl text-base text-muted sm:block sm:text-lg">{t('hero.subtitle')}</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm sm:mt-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-3 py-1 font-medium text-sage">
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M10 1.5 3 4.5v5c0 4.2 3 7.8 7 9 4-1.2 7-4.8 7-9v-5l-7-3Zm-1 12-3.5-3.5 1.4-1.4L9 10.7l4.1-4.1 1.4 1.4L9 13.5Z" /></svg>
            {t('hero.privacy')}
          </span>
          {t('hero.points').map((p) => (
            <span key={p} className="hidden items-center gap-1.5 text-muted sm:inline-flex">
              <span className="text-brand" aria-hidden="true">✓</span>{p}
            </span>
          ))}
        </div>
      </div>
      <div id="create" className="relative mx-auto max-w-6xl scroll-mt-24 px-3 pb-14 sm:px-4">
        <ErrorBoundary><Tool /></ErrorBoundary>
      </div>
    </section>
  );
}
