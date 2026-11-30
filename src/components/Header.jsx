import { useI18n } from '../i18n/index.jsx';
import Logo from './Logo.jsx';
import LanguageSwitcher from './LanguageSwitcher.jsx';
import { navigate } from '../App.jsx';
import { newCount, TAB_EVENT } from './DesignCatalog.jsx';
import { useDesigns } from '../lib/designs.js';

export function goToSection(e, id, route) {
  e.preventDefault();
  if (route !== 'home') {
    navigate('/#' + id);
    setTimeout(() => document.getElementById(id)?.scrollIntoView(), 30);
  } else {
    document.getElementById(id)?.scrollIntoView();
    history.replaceState({}, '', '#' + id);
  }
}

export default function Header({ route }) {
  const { t } = useI18n();
  const { designs } = useDesigns();
  const n = newCount(designs);
  const openNew = (e) => {
    goToSection(e, 'catalog', route);
    setTimeout(() => window.dispatchEvent(new CustomEvent(TAB_EVENT, { detail: n ? 'new' : 'winter' })), 60);
  };
  const links = [
    ['catalog', t('nav.catalog')],
    ['how', t('nav.how')],
    ['pricing', t('nav.pricing')],
    ['faq', t('nav.faq')],
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper">
      <a href="/#catalog" onClick={openNew} className="block bg-ink px-4 py-2 text-center text-[13px] font-medium text-white hover:bg-black" data-testid="weekly-banner">
        {t('catalog.banner', { n })} <span className="ml-1 underline underline-offset-2">{t('catalog.bannerCta')} →</span>
      </a>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
        <a href="/" onClick={(e) => { e.preventDefault(); navigate('/'); }} aria-label="PhotoPattern">
          <Logo />
        </a>
        <nav className="hidden items-center gap-6 text-sm font-medium text-muted md:flex">
          {links.map(([id, label]) => (
            <a key={id} href={`/#${id}`} onClick={(e) => goToSection(e, id, route)} className="hover:text-ink">{label}</a>
          ))}
        </nav>
        <LanguageSwitcher />
      </div>
      <nav className="flex justify-center gap-5 border-t border-line/60 py-1.5 text-[13px] font-medium text-muted md:hidden">
        {links.map(([id, label]) => (
          <a key={id} href={`/#${id}`} onClick={(e) => goToSection(e, id, route)} className="px-1 py-1">{label}</a>
        ))}
      </nav>
    </header>
  );
}
