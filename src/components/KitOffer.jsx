import { useEffect, useState } from 'react';
import { Button, Spinner } from './ui.jsx';
import { KITS, kitPrice, guessCountry, prepareKitImages, startKitCheckout, KITS_ENABLED } from '../lib/kits.js';
import { funnel } from '../lib/funnel.js';

const FLAG = { MX: '🇲🇽', CA: '🇨🇦', US: '🇺🇸' };

// "Get it as a complete kit at home": country, exact print preview, price with
// shipping, consent to send the image to the workshop, then Stripe.
export default function KitOffer({ kit, source, t, lang }) {
  const k = KITS[kit];
  const [country, setCountry] = useState(() => {
    const g = guessCountry(lang);
    return k.countries.includes(g) ? g : k.countries[0];
  });
  const guessed = guessCountry(lang);
  const [files, setFiles] = useState(null);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    let alive = true;
    setFiles(null);
    if (source) prepareKitImages(source, kit).then((f) => { if (alive) setFiles(f); }).catch(() => {});
    return () => { alive = false; };
  }, [source, kit]);

  const order = async () => {
    if (!files || !agree || busy) return;
    funnel('kit_checkout');
    setBusy(true); setMsg('');
    try {
      const r = await startKitCheckout({ kit, country, lang, files });
      if (r === 'demo') { setDone(true); setBusy(false); }
    } catch {
      setMsg(t('kitOffer.error'));
      setBusy(false);
    }
  };

  return (
    <section className="mt-4 rounded-3xl border-2 border-sage/30 bg-sage-soft/30 p-5 sm:p-6" data-testid="kit-offer">
      <h3 className="text-lg font-semibold">📦 {t('kitOffer.title')}</h3>
      <p className="mt-1 text-sm text-muted">{t(`kitInterest.desc.${kit}`)}</p>

      <div className="mt-4 grid gap-4 sm:grid-cols-[auto_1fr]">
        <figure className="w-36 shrink-0 sm:w-44">
          {files ? (
            <img src={files.preview} alt="" className="w-full rounded-lg border border-line bg-white shadow-sm" data-testid="kit-preview" />
          ) : (
            <div className="grid aspect-[3/4] place-items-center rounded-lg border border-line bg-paper"><Spinner /></div>
          )}
          <figcaption className="mt-1 text-xs text-muted">{t('kitOffer.printed', { size: lang === 'en' ? `${k.inch} (${k.cm})` : k.cm })}</figcaption>
        </figure>

        <div className="min-w-0">
          <p className="text-sm font-semibold">{t('kitOffer.shipTo')}</p>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={t('kitOffer.shipTo')}>
            {k.countries.map((c) => (
              <button
                key={c} type="button" role="radio" aria-checked={country === c}
                onClick={() => setCountry(c)}
                className={`rounded-full border px-3 py-1.5 text-sm ${country === c ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}
                data-testid={`kit-country-${c}`}
              >
                {FLAG[c]} {t(`kitOffer.countries.${c}`)}
              </button>
            ))}
          </div>
          {!k.countries.includes(guessed) && <p className="mt-2 text-xs text-muted" data-testid="kit-not-here">{t(`kitOffer.notHere.${kit}`)}</p>}

          <p className="mt-3 text-2xl font-semibold" data-testid="kit-price">{kitPrice(kit, country, lang)}</p>
          <p className="text-xs text-muted">{t('kitOffer.priceNote')}</p>

          {files?.lowRes && <p role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm" data-testid="kit-lowres">{t('kitOffer.lowRes')}</p>}

          <label className="mt-3 flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={agree} onChange={(e) => setAgree(e.target.checked)} data-testid="kit-consent" />
            <span>{t('kitOffer.consent')}</span>
          </label>

          {done ? (
            <p role="status" className="mt-3 rounded-xl bg-white px-3 py-2 text-sm" data-testid="kit-demo-done">{t('kitOffer.demoDone')}</p>
          ) : (
            <Button className="mt-3 w-full sm:w-auto" onClick={order} disabled={!files || files.lowRes || !agree || busy} data-testid="kit-order">
              {busy ? <><Spinner />{t('kitOffer.opening')}</> : t('kitOffer.cta', { price: kitPrice(kit, country, lang) })}
            </Button>
          )}
          {msg && <p role="alert" className="mt-2 text-sm text-brand">{msg}</p>}
          <p className="mt-2 text-xs text-muted">{t('kitOffer.footnote')}{!KITS_ENABLED && ` ${t('unlock.demoBadge')}`}</p>
        </div>
      </div>
    </section>
  );
}
