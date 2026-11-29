import { useI18n, LANG_CODES } from '../i18n/index.jsx';

export default function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t('nav.language')} className="flex rounded-full border border-line bg-white p-0.5 text-sm">
      {LANG_CODES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          title={t(`lang.${l}`)}
          className={`min-w-10 rounded-full px-2.5 py-1.5 font-semibold transition ${lang === l ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
