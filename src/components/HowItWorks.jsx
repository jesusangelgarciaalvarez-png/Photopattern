import { useI18n } from '../i18n/index.jsx';

const ICONS = ['📷', '🌿', '🧵', '🖨️'];

export default function HowItWorks() {
  const { t } = useI18n();
  return (
    <section id="how" className="scroll-mt-24 border-t border-line bg-white py-14">
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="text-center font-display text-3xl font-semibold">{t('how.title')}</h2>
        <p className="mt-2 text-center text-muted">{t('how.subtitle')}</p>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {t('how.items').map((it, i) => (
            <li key={i} className="rounded-2xl border border-line bg-paper/60 p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-brand text-sm font-bold text-white">{i + 1}</span>
                <span className="text-2xl" aria-hidden="true">{ICONS[i]}</span>
              </div>
              <h3 className="mt-3 font-semibold">{it.title}</h3>
              <p className="mt-1 text-sm text-muted">{it.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
