import { useI18n } from '../i18n/index.jsx';

export default function Faq() {
  const { t } = useI18n();
  return (
    <section id="faq" className="scroll-mt-24 border-t border-line bg-white py-14">
      <div className="mx-auto max-w-3xl px-4">
        <h2 className="text-center font-display text-3xl font-semibold">{t('faq.title')}</h2>
        <div className="mt-8 divide-y divide-line rounded-2xl border border-line">
          {t('faq.items').map((it, i) => (
            <details key={i} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {it.q}
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-paper text-lg transition group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="mt-3 text-muted">{it.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
