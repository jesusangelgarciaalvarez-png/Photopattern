import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n/index.jsx';
import StepUpload from './steps/StepUpload.jsx';
import StepBackground from './steps/StepBackground.jsx';
import StepSettings from './steps/StepSettings.jsx';
import StepPreview from './steps/StepPreview.jsx';
import { Button } from './ui.jsx';
import { composite, isScene, sceneLoaded, loadScene, setCustomScene, registerScenes } from '../lib/backdrops.js';
import { buildGridPattern } from '../lib/quantize.js';
import { buildPbn } from '../lib/pbn.js';
import { gridDims, PBN_SCALE } from '../lib/render.js';
import { baseSize } from '../lib/layout.js';
import { buildMaterials } from '../lib/materials.js';
import { applyEdits } from '../lib/edits.js';
import { addMessage, defaultMessage } from '../lib/text.js';
import { vivid } from '../lib/enhance.js';
import { designToBlob, LEVEL_SETTINGS, loadRemoteCatalog, DESIGNS } from '../lib/designs.js';
import { track } from '../lib/catalogStats.js';
import { funnel, visitSource } from '../lib/funnel.js';
import { completeCheckout, usePayment } from '../lib/payment.js';
import { PICK_EVENT } from './DesignCatalog.jsx';
import {
  saveProject, loadProject, clearProject, canvasToBlob, blobToCanvas, loadImage, makeCropCanvas, photoFromBlob,
} from '../lib/storage.js';

const STEPS = ['upload', 'background', 'settings', 'preview'];

const defaultBg = { mode: 'keep', cutout: null, backdrop: 'cream', scale: 1, offX: 0, offY: 0, blur: 0.35, customBlob: null };
const defaultSettings = (lang) => ({
  type: 'cross',
  size: 'large',
  customSize: 200,
  colors: 50,
  ease: 'photo',
  fabric: 14,
  drill: 'square',
  largePrint: false,
  vivid: true,
  paper: lang === 'en' ? 'letter' : 'a4',
  style: 'color',
  message: { ...defaultMessage },
});
const defaultGift = { to: '', from: '', message: '' };

/** Compute the base pattern for the current composite + settings (debounced). */
// The heavy work runs in a Web Worker when the browser supports it (keeps the
// page responsive on phones); otherwise, or if the worker fails, on the page.
const WORKER_OK = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap !== 'undefined';
let worker = null;
let workerBroken = false;
function getWorker() {
  if (!WORKER_OK || workerBroken) return null;
  if (!worker) {
    try { worker = new Worker(new URL('../lib/pattern.worker.js', import.meta.url), { type: 'module' }); } catch { workerBroken = true; return null; }
  }
  return worker;
}
const pending = new Set(); // resolvers of jobs in flight
function stopWorker() {
  if (worker) { worker.terminate(); worker = null; }
  for (const r of pending) r(null);
  pending.clear();
}

function computeHere(source, settings, w, h, shape) {
  const src = settings.vivid ? vivid(source) : source;
  return settings.type === 'pbn'
    ? buildPbn(src, w, h, settings.colors, shape, settings.ease)
    : buildGridPattern(src, w, h, settings.colors, shape, settings.ease);
}

async function computeInWorker(source, settings, w, h, shape, id) {
  const wk = getWorker();
  if (!wk) return null;
  const [image, subject] = await Promise.all([createImageBitmap(source), source.__subject ? createImageBitmap(source.__subject) : null]);
  return new Promise((res) => {
    const resolve = (v) => { pending.delete(res); res(v); };
    pending.add(res);
    const done = (e) => {
      if (e.data?.id !== id) return;
      wk.removeEventListener('message', done);
      wk.removeEventListener('error', fail);
      resolve(e.data.error ? null : e.data.pattern);
    };
    const fail = () => { wk.removeEventListener('message', done); wk.removeEventListener('error', fail); workerBroken = true; stopWorker(); resolve(null); };
    wk.addEventListener('message', done);
    wk.addEventListener('error', fail);
    wk.postMessage({ id, image, subject, type: settings.type, w, h, colors: settings.colors, shape, ease: settings.ease, vivid: !!settings.vivid }, [image, ...(subject ? [subject] : [])]);
  });
}

function usePattern(source, settings, enabled) {
  const [state, setState] = useState({ pattern: null, busy: false, key: '' });
  const job = useRef(0);
  const running = useRef(false);
  const shape = source?.__shape || 'rect';
  const base = baseSize(settings);
  const key = source ? `${source.__id}|${shape}|${settings.type}|${base}|${settings.colors}|${settings.ease}|${settings.vivid ? 'v' : ''}` : '';
  useEffect(() => {
    if (!enabled || !source || key === state.key) return;
    const id = ++job.current;
    setState((s) => ({ ...s, busy: true }));
    const timer = setTimeout(async () => {
      if (id !== job.current) return;
      const [gw, gh] = gridDims(base, source.width, source.height);
      const [w, h] = settings.type === 'pbn' ? [gw * PBN_SCALE, gh * PBN_SCALE] : [gw, gh];
      // A newer request replaces one still computing (no queue of stale work).
      if (running.current) stopWorker();
      running.current = true;
      let pattern = null;
      try { pattern = await computeInWorker(source, settings, w, h, shape, id); } catch { pattern = null; }
      if (id !== job.current) return;
      if (!pattern) pattern = computeHere(source, settings, w, h, shape);
      running.current = false;
      if (id === job.current) setState({ pattern, busy: false, key });
    }, 80);
    return () => clearTimeout(timer);
  }, [source, key, shape, base, enabled, settings.type, settings.colors, settings.ease, settings.vivid, state.key]);
  return state.key === key ? state : { ...state, busy: !!source && enabled };
}

let compositeSeq = 0;

export default function Tool() {
  const { t, lang } = useI18n();
  const [step, setStep] = useState(0);
  const stepRef = useRef(0);
  stepRef.current = step;
  const [photo, setPhoto] = useState(null); // { id, url, img, blob }
  // Paid patterns left (bundle credits) and whether the current photo is already unlocked.
  const { credits, isPaid: creditPaid } = usePayment(photo?.id);
  const [crop, setCrop] = useState(null); // { canvas, aspect, shapeId, shape, area, zoom, position }
  const [bg, setBg] = useState(defaultBg);
  const [settings, setSettings] = useState(() => defaultSettings(lang));
  const [edits, setEdits] = useState([]);
  const [gift, setGift] = useState(defaultGift);
  const [saved, setSaved] = useState(null); // a previous project found on this device
  const [restoring, setRestoring] = useState(false);
  const top = useRef(null);

  // Paper default follows language until the user picks one.
  const paperTouched = useRef(false);
  useEffect(() => {
    if (!paperTouched.current) setSettings((s) => ({ ...s, paper: lang === 'en' ? 'letter' : 'a4' }));
  }, [lang]);

  // Look for an autosaved project once.
  useEffect(() => {
    loadProject().then((p) => { if (p?.photoBlob && p?.crop?.area) setSaved(p); });
  }, []);

  // Deep links from the SEO pages: ?type=cross|pbn|diamond and ?design=<id>.
  useEffect(() => {
    let q;
    try { q = new URLSearchParams(window.location.search); } catch { return; }
    const type = q.get('type');
    if (['cross', 'pbn', 'diamond'].includes(type)) setSettings((st) => ({ ...st, type, colors: type === 'pbn' ? Math.min(st.colors, 35) : st.colors, ease: type === 'pbn' && st.ease === 'photo' ? 'detail' : st.ease }));
    const id = q.get('design');
    if (id) {
      const d = DESIGNS.find((x) => x.id === id);
      if (d) setTimeout(() => window.dispatchEvent(new CustomEvent(PICK_EVENT, { detail: d })), 300);
    }
  }, []);

  // Back from Stripe Checkout: confirm the payment, then reopen the project.
  const [checkout, setCheckout] = useState(() => {
    try { return new URLSearchParams(window.location.search).has('session_id') ? { status: 'verifying' } : null; } catch { return null; }
  });
  useEffect(() => {
    completeCheckout().then((r) => {
      if (!r) return;
      setCheckout(r);
      if (r.status === 'paid') { track(r.designId, 'purchase'); funnel('paid'); }
    });
  }, []);
  // Back from paying a physical kit (Stripe only returns here after payment).
  const [kitReturn, setKitReturn] = useState(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      const id = q.get('kit_order');
      if (id && /^PP-[A-Z0-9]{6,12}$/.test(id)) return { order: id };
      if (q.has('kit_cancel')) return { cancel: true };
    } catch { /* ignore */ }
    return null;
  });
  useEffect(() => {
    if (!kitReturn) return;
    if (kitReturn.order) funnel('kit_paid');
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete('kit_order'); u.searchParams.delete('kit_cancel');
      window.history.replaceState(window.history.state, '', u);
    } catch { /* ignore */ }
  }, [kitReturn]);
  // Anonymous step counter: one "land" per visit (source read before the URL changes).
  useEffect(() => { visitSource(); funnel('land'); }, []);
  const autoRestored = useRef(false);
  useEffect(() => {
    if (!checkout || checkout.status === 'verifying' || !saved || photo || autoRestored.current) return;
    autoRestored.current = true;
    restore();
    document.getElementById('create')?.scrollIntoView({ block: 'start' });
  }, [checkout, saved, photo]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (bg.mode !== 'remove' || !isScene(bg.backdrop) || sceneLoaded(bg.backdrop)) return;
    let alive = true;
    const p = bg.backdrop === 'custom'
      ? (bg.customBlob ? setCustomScene(bg.customBlob).then(() => true) : Promise.resolve(false))
      : /^s-/.test(bg.backdrop)
        ? loadRemoteCatalog().then((r) => { registerScenes(r.scenes || []); return loadScene(bg.backdrop); })
        : loadScene(bg.backdrop);
    p.then((ok) => { if (alive) setBg((b) => (ok ? { ...b } : { ...b, backdrop: 'cream' })); });
    return () => { alive = false; };
  }, [bg.mode, bg.backdrop, bg.customBlob]);

  const source = useMemo(() => {
    if (!crop?.canvas) return null;
    const c = bg.mode === 'remove' && bg.cutout
      ? composite(bg.cutout, bg.backdrop, bg)
      : crop.canvas;
    c.__shape = crop.shape || 'rect';
    c.__id = `${crop.canvas.__id}-${bg.mode}-${bg.mode === 'remove' && bg.cutout ? `${bg.backdrop}-${bg.scale}-${bg.offX}-${bg.offY}-${bg.blur}` : ''}-${++compositeSeq}`;
    return c;
  }, [crop, bg]);

  // Start building the pattern already on step 2 (in the background worker),
  // so step 3 is usually ready on arrival. Without a worker, wait for step 3.
  const pat = usePattern(source, settings, step >= 2 || (step >= 1 && WORKER_OK && !workerBroken));

  // Edits belong to one generated pattern; a new pattern starts clean.
  const editKey = useRef('');
  useEffect(() => {
    if (pat.key && editKey.current && pat.key !== editKey.current) setEdits([]);
    if (pat.key) editKey.current = pat.key;
  }, [pat.key]);

  const finalPat = useMemo(() => {
    if (!pat.pattern) return { ...pat, materials: null };
    const pattern = addMessage(applyEdits(pat.pattern, settings.type, edits), settings.type, settings.message);
    return { ...pat, pattern, materials: buildMaterials(pattern, settings.type, settings) };
  }, [pat, edits, settings]);

  // Autosave (debounced) – only on this device.
  const cutoutBlob = useRef({ canvas: null, blob: null });
  useEffect(() => {
    if (!photo?.blob || !crop?.area || restoring) return;
    const timer = setTimeout(async () => {
      let cb = null;
      if (bg.cutout) {
        if (cutoutBlob.current.canvas !== bg.cutout) {
          cutoutBlob.current = { canvas: bg.cutout, blob: await canvasToBlob(bg.cutout) };
        }
        cb = cutoutBlob.current.blob;
      }
      const { canvas, ...cropData } = crop;
      void canvas;
      const { cutout, ...bgData } = bg;
      void cutout;
      saveProject({ photoBlob: photo.blob, photoId: photo.id, designId: photo.designId || null, crop: cropData, bg: bgData, cutoutBlob: cb, settings, edits, gift, step });
    }, 700);
    return () => clearTimeout(timer);
  }, [photo, crop, bg, settings, edits, gift, step, restoring]);

  const restore = async () => {
    const p = saved;
    if (!p) return;
    setRestoring(true);
    try {
      const url = URL.createObjectURL(p.photoBlob);
      const img = await loadImage(url);
      const ph = { id: p.photoId, url, img, blob: p.photoBlob, designId: p.designId || undefined };
      const canvas = makeCropCanvas(img, p.crop.area, p.photoId);
      let cutout = null;
      if (p.cutoutBlob) {
        cutout = await blobToCanvas(p.cutoutBlob);
        cutout.__id = canvas.__id + ':cut';
      }
      setPhoto(ph);
      setCrop({ ...p.crop, canvas });
      setBg({ ...defaultBg, ...p.bg, cutout, mode: p.bg?.mode === 'remove' && !cutout ? 'keep' : p.bg?.mode || 'keep' });
      setSettings((s) => ({ ...s, ...p.settings }));
      setGift({ ...defaultGift, ...(p.gift || {}) });
      editKey.current = '';
      setEdits(p.edits || []);
      setSaved(null);
      setStep(Math.min(3, p.step || 1));
    } catch {
      setSaved(null);
    } finally {
      setRestoring(false);
    }
  };

  // A ready-made design was chosen (landing catalog or step 1 catalog).
  const [designBusy, setDesignBusy] = useState(false);
  const [suggested, setSuggested] = useState(null);
  useEffect(() => {
    const on = async (e) => {
      const d = e.detail;
      setDesignBusy(true);
      top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      try {
        const p = await photoFromBlob(await designToBlob(d), { designId: d.id });
        track(d.id, 'select');
        setPhoto(p);
        setCrop(null);
        setBg(defaultBg);
        setEdits([]);
        setSaved(null);
        // Pre-select settings that match the design's difficulty.
        setSettings((s) => ({ ...s, ...(LEVEL_SETTINGS[d.level] || {}) }));
        setSuggested(d.level || null);
        setStep(0);
      } catch (err) {
        console.error('design load failed', err);
      } finally {
        setDesignBusy(false);
      }
    };
    window.addEventListener(PICK_EVENT, on);
    return () => window.removeEventListener(PICK_EVENT, on);
  }, []);

  const show = (n) => {
    setStep(n);
    requestAnimationFrame(() => {
      const el = top.current;
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };
  const go = (n) => {
    if (n === 1) funnel(photo?.designId ? 'design' : photo?.sample ? 'sample_photo' : 'own_photo');
    funnel(['background', 'settings', 'preview'][n - 1]);
    // One browser-history entry per step, so the phone's Back button goes to
    // the previous step instead of leaving the site.
    try { window.history.pushState({ ppStep: n }, ''); } catch { /* ignore */ }
    show(n);
  };
  useEffect(() => {
    const onPop = (e) => {
      const s = e.state?.ppStep;
      if (typeof s === 'number') show(s);
      else if (stepRef.current > 0) show(0);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const reset = () => {
    setPhoto(null);
    setCrop(null);
    setBg(defaultBg);
    setEdits([]);
    setGift(defaultGift);
    clearProject();
    go(0);
  };

  const updateSettings = (patch) => {
    if ('paper' in patch) paperTouched.current = true;
    setSettings((s) => {
      const next = { ...s, ...patch };
      // Paint by numbers stays practical: at most 35 paints, no photo blending.
      if (next.type === 'pbn') {
        if (next.colors > 35) next.colors = 35;
        if (next.ease === 'photo') next.ease = 'detail';
      }
      return next;
    });
  };

  return (
    <div ref={top} className="scroll-mt-28 overflow-clip rounded-3xl border border-line bg-card shadow-[0_10px_40px_-20px_rgba(60,40,20,0.35)]">
      {/* Stepper */}
      <ol className="grid grid-cols-4 border-b border-line bg-paper/60 text-xs sm:text-sm">
        {STEPS.map((s, i) => {
          const reachable = i < step || (i >= 1 && crop);
          const active = i === step;
          return (
            <li key={s} className="min-w-0">
              <button
                type="button"
                disabled={!reachable || active}
                onClick={() => go(i)}
                aria-current={active ? 'step' : undefined}
                className={`flex w-full flex-col items-center gap-1 px-1 py-2.5 sm:flex-row sm:py-3 sm:justify-center sm:gap-2 ${active ? 'text-ink' : reachable ? 'text-muted hover:text-ink' : 'text-muted/50'}`}
              >
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold ${active ? 'bg-brand text-white' : i < step ? 'bg-sage text-white' : 'bg-line text-muted'}`}>
                  {i < step ? '✓' : i + 1}
                </span>
                <span className="hidden truncate font-medium sm:inline">{t(`steps.${s}`)}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="p-4 sm:p-6">
        <p className="-mt-1 mb-3 text-xs font-semibold uppercase tracking-wide text-muted sm:sr-only" aria-live="polite">
          {t('steps.stepOf', { n: step + 1 })} · {t(`steps.${STEPS[step]}`)}
        </p>
        {checkout && (
          <div role="status" data-testid="checkout-status" className={`mb-4 flex items-start justify-between gap-3 rounded-2xl border p-4 text-sm ${checkout.status === 'paid' ? 'border-sage/40 bg-sage-soft/60' : 'border-line bg-paper'}`}>
            <p>{checkout.status === 'verifying' ? `⏳ ${t('unlock.verifying')}` : checkout.status === 'paid' ? `✅ ${t('unlock.paidOk')}` : checkout.status === 'cancel' ? t('unlock.cancelled') : t('unlock.verifyFailed')}</p>
            {checkout.status !== 'verifying' && <button type="button" className="text-muted" aria-label={t('unlock.cancel')} onClick={() => setCheckout(null)}>✕</button>}
          </div>
        )}
        {kitReturn && (
          <div role="status" data-testid="kit-status" className={`mb-4 flex items-start justify-between gap-3 rounded-2xl border p-4 text-sm ${kitReturn.order ? 'border-sage/40 bg-sage-soft/60' : 'border-line bg-paper'}`}>
            <p>{kitReturn.order ? <>✅ <strong>{t('kitOffer.paidTitle')}</strong> {t('kitOffer.paidText', { order: kitReturn.order })}</> : t('kitOffer.cancelled')}</p>
            <button type="button" className="text-muted" aria-label={t('unlock.cancel')} onClick={() => setKitReturn(null)}>✕</button>
          </div>
        )}
        {credits > 0 && checkout?.status !== 'verifying' && (
          <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-brand/30 bg-brand-soft/50 p-4 text-sm sm:flex-row sm:items-center sm:justify-between" data-testid="credits-banner">
            <div>
              <p className="font-semibold">{t('unlock.creditsLeft', { n: credits })}</p>
              <p className="text-muted">{t('unlock.creditsHow')}</p>
              <p className="mt-1 text-xs text-muted">{t('unlock.creditsDevice')}</p>
            </div>
            {photo && creditPaid && (
              <Button variant="dark" onClick={reset} data-testid="start-another">{t('unlock.startAnother')} →</Button>
            )}
          </div>
        )}
        {saved && step === 0 && !photo && (
          <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-sage/40 bg-sage-soft/60 p-4 sm:flex-row sm:items-center sm:justify-between" data-testid="resume">
            <div>
              <p className="font-semibold">{t('resume.title')}</p>
              <p className="text-sm text-muted">{t('resume.desc')}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => { clearProject(); setSaved(null); }}>{t('resume.discard')}</Button>
              <Button variant="dark" onClick={restore} disabled={restoring} data-testid="resume-continue">{t('resume.continue')}</Button>
            </div>
          </div>
        )}
        {designBusy && (
          <p className="mb-3 flex items-center gap-2 rounded-xl bg-paper px-3 py-2 text-sm text-muted" aria-live="polite">⏳ {t('catalog.loading')}</p>
        )}
        {step === 0 && (
          <StepUpload
            key={photo?.id || 'empty'}
            photo={photo}
            setPhoto={(p) => { setPhoto(p); setCrop(null); setBg(defaultBg); setEdits([]); setSuggested(null); }}
            crop={crop}
            onDone={(c) => {
              setCrop(c);
              // New crop invalidates a previous cutout.
              setBg((b) => ({ ...b, cutout: null, mode: b.mode === 'remove' ? 'remove' : 'keep' }));
              go(1);
            }}
          />
        )}
        {step === 1 && crop && (
          <StepBackground photo={photo} crop={crop} bg={bg} setBg={setBg} preview={source} onBack={() => go(0)} onNext={() => go(2)} />
        )}
        {step === 2 && crop && (
          <StepSettings
            suggested={suggested}
            settings={settings}
            update={updateSettings}
            pat={finalPat}
            onBack={() => go(1)}
            onNext={() => go(3)}
          />
        )}
        {step === 3 && crop && (
          <StepPreview
            photoId={photo?.id}
            designId={photo?.designId}
            source={source}
            settings={settings}
            update={updateSettings}
            pat={finalPat}
            edits={edits}
            setEdits={setEdits}
            gift={gift}
            setGift={setGift}
            onBack={() => go(2)}
            onReset={reset}
          />
        )}
      </div>
    </div>
  );
}
