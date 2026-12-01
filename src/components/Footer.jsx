import { useI18n } from '../i18n/index.jsx';
import Logo from './Logo.jsx';
import { navigate } from '../App.jsx';
import { InstallButton } from './InstallApp.jsx';

export default function Footer() {
  const { t, lang } = useI18n();
  const seo = t('seo.pages');
  const link = (path, label) => (
    <a href={path} onClick={(e) => { e.preventDefault(); navigate(path); }} className="hover:text-ink">{label}</a>
  );
  return (
    <footer className="border-t border-line bg-paper py-10 text-sm">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Logo />
          <p className="mt-2 text-muted">{t('footer.tagline')}</p>
          <p className="mt-3 text-muted">
            {t('footer.contact')}: <a className="font-medium text-ink underline-offset-4 hover:underline" href="mailto:contact@photopattern.org">contact@photopattern.org</a>
          </p>
        </div>
        <nav className="flex flex-col gap-2 text-muted">
          {link('/privacy', t('footer.privacy'))}
          {link('/terms', t('footer.terms'))}
          {link('/refund', t('footer.refund'))}
          <InstallButton className="text-left font-medium text-ink hover:underline" />
        </nav>
      </div>
      {seo && typeof seo === 'object' && (
        <nav className="mx-auto mt-8 max-w-6xl px-4" aria-label={t('seo.nav.related')}>
          <p className="mb-2 font-semibold">{t('seo.nav.related')}</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-muted">
            {Object.values(seo).map((pg) => (
              <li key={pg.slug}><a className="hover:text-ink hover:underline" href={`/${lang}/${pg.slug}/`}>{pg.h1}</a></li>
            ))}
          </ul>
        </nav>
      )}
      <div className="mx-auto mt-8 max-w-6xl px-4 text-xs text-muted">
        <p>{t('footer.rights', { year: new Date().getFullYear() })}</p>
        <p className="mt-1">{t('footer.sampleCredit')}</p>
        <p className="mt-1">
          {t('footer.license')}{' '}
          <a className="underline underline-offset-2 hover:text-ink" href="https://github.com/jesusangelgarciaalvarez-png/Photopattern" target="_blank" rel="noopener">{t('footer.source')}</a>
        </p>
      </div>
    </footer>
  );
}
