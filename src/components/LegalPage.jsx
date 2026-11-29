import { useI18n } from '../i18n/index.jsx';
import { navigate } from '../App.jsx';

const UPDATED = '2026-11-29';

export default function LegalPage({ page }) {
  const { t, lang } = useI18n();
  const date = new Date(UPDATED + 'T12:00:00').toLocaleDateString(lang, { year: 'numeric', month: 'long', day: 'numeric' });
  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <a href="/" onClick={(e) => { e.preventDefault(); navigate('/'); }} className="text-sm text-muted hover:text-ink">← {t('legal.back')}</a>
      <p role="note" className="mt-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">{t('legal.draft')}</p>
      <h1 className="mt-6 font-display text-3xl font-semibold">{t(`legal.${page}.title`)}</h1>
      <p className="mt-1 text-sm text-muted">{t('legal.updated', { date })}</p>
      <div className="mt-6 space-y-6">
        {t(`legal.${page}.sections`).map((s) => (
          <section key={s.h}>
            <h2 className="text-lg font-semibold">{s.h}</h2>
            <p className="mt-1 leading-relaxed text-muted">{s.p}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
