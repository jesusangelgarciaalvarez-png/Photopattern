import { useI18n } from '../i18n/index.jsx';

const ICONS = ['🧵', '💬', '👀', '✨', '🎨', '✏️', '🖨️', '🎁', '🔒'];

export default function WhySection() {
  const { t } = useI18n();
  return (
    <section id="why" className="scroll-mt-24 py-14">
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="text-center font-display text-3xl font-semibold">{t('why.title')}</h2>
        <p className="mt-2 text-center text-muted">{t('why.subtitle')}</p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {t('why.items').map((it, i) => (
            <li key={i} className="rounded-2xl border border-line bg-white p-5">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-soft text-2xl" aria-hidden="true">{ICONS[i]}</span>
              <h3 className="mt-3 font-semibold">{it.title}</h3>
              <p className="mt-1 text-sm text-muted">{it.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
