import { useState } from 'react';
import { useI18n } from '../i18n/index.jsx';
import Tool from './Tool.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';
import { Button } from './ui.jsx';
import { visitSource, funnel } from '../lib/funnel.js';
import { fmtUsd } from '../lib/price.js';
import { PLANS } from '../lib/payment.js';
import { OPEN_UPLOAD, OPEN_DESIGNS } from '../lib/events.js';


/**
 * Visitors from the Facebook/Instagram pet ad (fbclid / utm_source, or
 * ?promo=pet) see the ad's promise first – "your pet in cross-stitch" – with
 * one big button that opens the photo picker, instead of the general page
 * where they had to scroll to find what to do.
 */
function useAdLanding() {
  return useState(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.get('promo') === 'pet') return true;
      if (q.get('promo')) return false;
      return visitSource() === 'ad';
    } catch { return false; }
  })[0];
}

function openStep(eventName, step) {
  funnel(step);
  // Dispatched synchronously inside the tap, so the browser lets the upload
  // step open the phone's photo picker.
  const ev = new CustomEvent(eventName, { cancelable: true });
  window.dispatchEvent(ev);
  if (!ev.defaultPrevented) document.getElementById('create')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function BeforeAfter({ t }) {
  return (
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
  );
}

function AdHero({ t, lang }) {
  return (
    <div className="relative mx-auto max-w-xl px-4 pt-6 pb-6 text-center sm:pt-10" data-testid="ad-hero">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand sm:text-sm">{t('hero.ad.eyebrow')}</p>
      <h1 className="mt-2 font-display text-3xl leading-tight font-semibold sm:text-5xl">{t('hero.ad.title')}</h1>
      <p className="mt-2 text-base text-muted sm:text-lg">{t('hero.ad.subtitle')}</p>
      <BeforeAfter t={t} />
      <div className="mx-auto mt-5 flex max-w-sm flex-col gap-2">
        <Button className="w-full !min-h-14 text-lg" onClick={() => openStep(OPEN_UPLOAD, 'ad_cta_photo')} data-testid="ad-upload">📸 {t('hero.ad.cta')}</Button>
        <button type="button" onClick={() => openStep(OPEN_DESIGNS, 'ad_cta_design')} className="min-h-11 text-sm font-semibold text-brand underline underline-offset-4" data-testid="ad-designs">
          {t('hero.ad.ctaDesign')}
        </button>
      </div>
      <p className="mt-3 text-xs text-muted">{t('hero.ad.note', { price: fmtUsd(PLANS.single.price, lang) })}</p>
      <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-3 py-1 text-sm font-medium text-sage">
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M10 1.5 3 4.5v5c0 4.2 3 7.8 7 9 4-1.2 7-4.8 7-9v-5l-7-3Zm-1 12-3.5-3.5 1.4-1.4L9 10.7l4.1-4.1 1.4 1.4L9 13.5Z" /></svg>
        {t('hero.privacy')}
      </span>
    </div>
  );
}

export default function Hero() {
  const { t, lang } = useI18n();
  const ad = useAdLanding();
  return (
    <section className="relative overflow-clip">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-brand-soft/70 to-transparent" />
      {ad ? <AdHero t={t} lang={lang} /> : (
      <div className="relative mx-auto max-w-6xl px-4 pt-8 pb-6 text-center sm:pt-12">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand sm:text-sm">{t('hero.eyebrow')}</p>
        <h1 className="mx-auto mt-3 max-w-3xl font-display text-3xl leading-tight font-semibold sm:text-5xl">{t('hero.title')}</h1>
        <BeforeAfter t={t} />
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
      )}
      <div id="create" className="relative mx-auto max-w-6xl scroll-mt-24 px-3 pb-14 sm:px-4">
        <ErrorBoundary><Tool /></ErrorBoundary>
      </div>
    </section>
  );
}
