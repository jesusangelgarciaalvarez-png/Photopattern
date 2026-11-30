import { useEffect, useState } from 'react';
import Header from './components/Header.jsx';
import Hero from './components/Hero.jsx';
import HowItWorks from './components/HowItWorks.jsx';
import Pricing from './components/Pricing.jsx';
import Faq from './components/Faq.jsx';
import CatalogSection from './components/CatalogSection.jsx';
import WhySection from './components/WhySection.jsx';
import ExamplesSection from './components/ExamplesSection.jsx';
import Footer from './components/Footer.jsx';
import { InstallBanner } from './components/InstallApp.jsx';
import LegalPage from './components/LegalPage.jsx';

const LEGAL = ['privacy', 'terms', 'refund'];
const routeOf = () => {
  const p = window.location.pathname.replace(/^\/+|\/+$/g, '');
  return LEGAL.includes(p) ? p : 'home';
};

export function navigate(path) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export default function App() {
  const [route, setRoute] = useState(routeOf);
  useEffect(() => {
    const on = () => {
      setRoute(routeOf());
      if (!window.location.hash) window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  useEffect(() => {
    if (route === 'home' && window.location.hash) {
      const el = document.getElementById(window.location.hash.slice(1));
      if (el) setTimeout(() => el.scrollIntoView(), 0);
    }
  }, [route]);

  return (
    <div className="min-h-screen flex flex-col">
      <Header route={route} />
      <main className="flex-1">
        {route === 'home' ? (
          <>
            <Hero />
            <CatalogSection />
            <WhySection />
            <ExamplesSection />
            <HowItWorks />
            <Pricing />
            <Faq />
          </>
        ) : (
          <LegalPage page={route} />
        )}
      </main>
      <Footer />
      <InstallBanner />
    </div>
  );
}
