import { useI18n } from '../i18n/index.jsx';
import { Button } from './ui.jsx';
import { PLANS } from '../lib/payment.js';
import { mxnApprox, fmtUsd } from '../lib/price.js';

function Plan({ k, featured }) {
  const { t, lang } = useI18n();
  const mxn = mxnApprox(PLANS[k].price, lang);
  return (
    <div className={`relative flex flex-col rounded-3xl border-2 bg-white p-6 ${featured ? 'border-brand shadow-lg' : 'border-line'}`}>
      {featured && (
        <span className="absolute -top-3 left-6 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">{t(`pricing.${k}.badge`)}</span>
      )}
      <h3 className="text-lg font-semibold">{t(`pricing.${k}.name`)}</h3>
      <p className="mt-3">
        <span className="text-4xl font-semibold tracking-tight">{t(`pricing.${k}.price`, { price: fmtUsd(PLANS[k].price, lang) })}</span>
        <span className="ml-2 text-sm text-muted">{t(`pricing.${k}.unit`)}</span>
      </p>
      {mxn && <p className="mt-1 text-sm text-muted" data-testid={`mxn-${k}`}>{t('price.mxn', { n: mxn })}</p>}
      <ul className="mt-5 flex-1 space-y-2 text-sm">
        {t(`pricing.${k}.features`).map((f) => (
          <li key={f} className="flex gap-2"><span className="text-sage" aria-hidden="true">✓</span>{f}</li>
        ))}
      </ul>
      <Button
        variant={featured ? 'primary' : 'ghost'}
        className="mt-6 w-full"
        onClick={() => document.getElementById('create')?.scrollIntoView()}
      >
        {t('pricing.cta')}
      </Button>
    </div>
  );
}

export default function Pricing() {
  const { t } = useI18n();
  return (
    <section id="pricing" className="scroll-mt-24 py-14">
      <div className="mx-auto max-w-4xl px-4">
        <h2 className="text-center font-display text-3xl font-semibold">{t('pricing.title')}</h2>
        <p className="mt-2 text-center text-muted">{t('pricing.subtitle')}</p>
        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <Plan k="single" />
          <Plan k="bundle" featured />
        </div>
        <p className="mx-auto mt-5 max-w-2xl text-center text-sm text-muted" data-testid="pricing-note">📦 {t('pricing.note')}</p>
      </div>
    </section>
  );
}
