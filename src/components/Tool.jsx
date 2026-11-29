import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n/index.jsx';
import StepUpload from './steps/StepUpload.jsx';
import StepBackground from './steps/StepBackground.jsx';
import StepSettings from './steps/StepSettings.jsx';
import StepPreview from './steps/StepPreview.jsx';
import { composite } from '../lib/backdrops.js';
import { buildGridPattern } from '../lib/quantize.js';
import { buildPbn } from '../lib/pbn.js';
import { gridDims, PBN_SCALE } from '../lib/render.js';
import { buildMaterials } from '../lib/materials.js';

const STEPS = ['upload', 'background', 'settings', 'preview'];

const defaultBg = { mode: 'keep', cutout: null, backdrop: 'cream', scale: 1, offX: 0, offY: 0 };

/** Compute the pattern for the current composite + settings (debounced). */
function usePattern(source, settings, enabled) {
  const [state, setState] = useState({ pattern: null, materials: null, busy: false, key: '' });
  const job = useRef(0);
  const shape = source?.__shape || 'rect';
  const key = source ? `${source.__id}|${shape}|${settings.type}|${settings.size}|${settings.colors}` : '';
  useEffect(() => {
    if (!enabled || !source || key === state.key) return;
    const id = ++job.current;
    setState((s) => ({ ...s, busy: true }));
    const timer = setTimeout(() => {
      if (id !== job.current) return;
      const [gw, gh] = gridDims(settings.size, source.width, source.height);
      const pattern = settings.type === 'pbn'
        ? buildPbn(source, gw * PBN_SCALE, gh * PBN_SCALE, settings.colors, shape)
        : buildGridPattern(source, gw, gh, settings.colors, shape);
      const materials = buildMaterials(pattern, settings.type);
      if (id === job.current) setState({ pattern, materials, busy: false, key });
    }, 60);
    return () => clearTimeout(timer);
  }, [source, key, shape, enabled, settings.type, settings.size, settings.colors, state.key]);
  return state.key === key ? state : { ...state, busy: !!source && enabled };
}

let compositeSeq = 0;

export default function Tool() {
  const { t, lang } = useI18n();
  const [step, setStep] = useState(0);
  const [photo, setPhoto] = useState(null); // { id, url, img }
  const [crop, setCrop] = useState(null); // { canvas, aspect, area, zoom, position }
  const [bg, setBg] = useState(defaultBg);
  const [settings, setSettings] = useState({
    type: 'cross',
    size: 'small',
    colors: 25,
    paper: lang === 'en' ? 'letter' : 'a4',
    style: 'color',
  });
  const top = useRef(null);

  // Paper default follows language until the user picks one.
  const paperTouched = useRef(false);
  useEffect(() => {
    if (!paperTouched.current) setSettings((s) => ({ ...s, paper: lang === 'en' ? 'letter' : 'a4' }));
  }, [lang]);

  const source = useMemo(() => {
    if (!crop?.canvas) return null;
    const c = bg.mode === 'remove' && bg.cutout
      ? composite(bg.cutout, bg.backdrop, bg)
      : crop.canvas;
    c.__shape = crop.shape || 'rect';
    c.__id = `${crop.canvas.__id}-${bg.mode}-${bg.mode === 'remove' && bg.cutout ? `${bg.backdrop}-${bg.scale}-${bg.offX}-${bg.offY}` : ''}-${++compositeSeq}`;
    return c;
  }, [crop, bg]);

  const pat = usePattern(source, settings, step >= 2);

  const go = (n) => {
    setStep(n);
    requestAnimationFrame(() => {
      const el = top.current;
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const reset = () => {
    setPhoto(null);
    setCrop(null);
    setBg(defaultBg);
    go(0);
  };

  const updateSettings = (patch) => {
    if ('paper' in patch) paperTouched.current = true;
    setSettings((s) => ({ ...s, ...patch }));
  };

  return (
    <div ref={top} className="scroll-mt-28 overflow-hidden rounded-3xl border border-line bg-card shadow-[0_10px_40px_-20px_rgba(60,40,20,0.35)]">
      {/* Stepper */}
      <ol className="grid grid-cols-4 border-b border-line bg-paper/60 text-xs sm:text-sm">
        {STEPS.map((s, i) => {
          const reachable = i < step || (i === 1 && crop) || (i === 2 && crop) || (i === 3 && crop);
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
        {step === 0 && (
          <StepUpload
            photo={photo}
            setPhoto={(p) => { setPhoto(p); setCrop(null); setBg(defaultBg); }}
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
            settings={settings}
            update={updateSettings}
            pat={pat}
            onBack={() => go(1)}
            onNext={() => go(3)}
          />
        )}
        {step === 3 && crop && (
          <StepPreview
            photoId={photo?.id}
            source={source}
            settings={settings}
            update={updateSettings}
            pat={pat}
            onBack={() => go(2)}
            onReset={reset}
          />
        )}
      </div>
    </div>
  );
}
