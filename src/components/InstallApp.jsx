import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/index.jsx';
import { useInstall } from '../lib/install.js';
import { Button } from './ui.jsx';

const KEY = 'pp_install_dismissed';
const SNOOZE_DAYS = 14;
export const DOWNLOADED = 'pp-pdf-downloaded';

function IosSteps({ onClose, t }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/40 p-3 sm:place-items-center" role="dialog" aria-modal="true" aria-label={t('install.title')} onClick={onClose}>
      <div className="w-full max-w-sm rounded-3xl bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()} data-testid="install-ios">
        <h3 className="text-lg font-semibold">📲 {t('install.title')}</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
          <li>{t('install.ios1')} <span aria-hidden="true" className="inline-block rounded border border-line px-1">⬆︎</span></li>
          <li>{t('install.ios2')}</li>
          <li>{t('install.ios3')}</li>
        </ol>
        <Button className="mt-4 w-full" onClick={onClose}>{t('install.ok')}</Button>
      </div>
    </div>
  );
}

/** Button (footer) – shows only when the app can be installed. */
export function InstallButton({ className = '' }) {
  const { t } = useI18n();
  const { mode, install } = useInstall();
  const [ios, setIos] = useState(false);
  if (!mode) return null;
  return (
    <>
      <button type="button" className={className} onClick={() => (mode === 'ios' ? setIos(true) : install())} data-testid="install-button">
        📲 {t('install.button')}
      </button>
      {ios && <IosSteps t={t} onClose={() => setIos(false)} />}
    </>
  );
}

/** Small dismissible bar on phones, shown after the first PDF download. */
export function InstallBanner() {
  const { t } = useI18n();
  const { mode, install } = useInstall();
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    if (!mode) return undefined;
    let snoozed = false;
    try { snoozed = Date.now() - Number(localStorage.getItem(KEY) || 0) < SNOOZE_DAYS * 864e5; } catch { /* ignore */ }
    const phone = window.matchMedia?.('(max-width: 768px)').matches;
    if (snoozed || !phone) return undefined;
    // Ask at a happy moment: right after a PDF download, not while working.
    let id;
    const on = () => { id = setTimeout(() => setShow(true), 1500); };
    window.addEventListener(DOWNLOADED, on);
    return () => { window.removeEventListener(DOWNLOADED, on); clearTimeout(id); };
  }, [mode]);
  const dismiss = () => { setShow(false); try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ } };
  if (!mode || !show) return ios ? <IosSteps t={t} onClose={() => setIos(false)} /> : null;
  return (
    <>
      <div className="fixed inset-x-3 bottom-3 z-40 flex items-center gap-3 rounded-2xl border border-line bg-card p-3 shadow-lg" role="region" aria-label={t('install.title')} data-testid="install-banner">
        <img src="/icons/icon-192.png" alt="" className="h-10 w-10 rounded-xl" />
        <p className="min-w-0 flex-1 text-sm"><span className="block font-semibold">{t('install.title')}</span><span className="text-muted">{t('install.desc')}</span></p>
        <Button className="!min-h-10 !px-3 !py-2 text-sm" onClick={async () => { if (mode === 'ios') setIos(true); else await install(); dismiss(); }}>{t('install.short')}</Button>
        <button type="button" onClick={dismiss} aria-label={t('install.later')} className="px-1 text-muted">✕</button>
      </div>
      {ios && <IosSteps t={t} onClose={() => setIos(false)} />}
    </>
  );
}
