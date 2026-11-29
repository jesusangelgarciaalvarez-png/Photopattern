import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n/index.jsx';
import { Button, ChoiceCards, Slider, NavBar, Spinner } from '../ui.jsx';
import { BACKDROP_GROUPS, composite } from '../../lib/backdrops.js';
import { removeBackground } from '../../lib/backgroundRemoval.js';

const cutoutCache = new Map();

function canvasToBlob(c) {
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

const MAX_SIDE = 1200;

/** Whole photo, downscaled: the model segments better with full context. */
function fullPhotoCanvas(img) {
  const s = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * s);
  c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  c.__scale = s;
  return c;
}

/**
 * Cut the crop area out of the full-photo cutout and firm up the alpha
 * (semi-transparent subjects look washed out once placed on a backdrop).
 */
function cropCutout(fullCut, scale, area, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(fullCut, area.x * scale, area.y * scale, area.width * scale, area.height * scale, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 3; i < d.length; i += 4) {
    const a = (d[i] / 255 - 0.12) / 0.6;
    d[i] = a <= 0 ? 0 : a >= 1 ? 255 : Math.round(a * a * (3 - 2 * a) * 255);
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function CanvasView({ source, className, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !source) return;
    c.width = source.width; c.height = source.height;
    c.getContext('2d').drawImage(source, 0, 0);
  }, [source]);
  return <canvas ref={ref} className={className} {...rest} />;
}

export default function StepBackground({ photo, crop, bg, setBg, preview, onBack, onNext }) {
  const { t } = useI18n();
  const [status, setStatus] = useState({ state: 'idle', pct: 0, phase: 'download', reason: '' });
  const drag = useRef(null);

  const run = async () => {
    const key = crop.canvas.__id;
    if (cutoutCache.has(key)) { setBg((b) => ({ ...b, cutout: cutoutCache.get(key) })); return; }
    setStatus({ state: 'loading', pct: 0, phase: 'download', reason: '' });
    try {
      let full = cutoutCache.get(photo.id);
      if (!full) {
        const src = fullPhotoCanvas(photo.img);
        const out = await removeBackground(await canvasToBlob(src), (pct, phase) => setStatus((s) => ({ ...s, pct, phase })));
        const bmp = await createImageBitmap(out);
        const fc = document.createElement('canvas');
        fc.width = src.width; fc.height = src.height;
        fc.getContext('2d').drawImage(bmp, 0, 0, fc.width, fc.height);
        full = { canvas: fc, scale: src.__scale };
        cutoutCache.set(photo.id, full);
      }
      const cut = cropCutout(full.canvas, full.scale, crop.area, crop.canvas.width, crop.canvas.height);
      cut.__id = key + ':cut';
      cutoutCache.set(key, cut);
      setBg((b) => ({ ...b, cutout: cut }));
      setStatus({ state: 'done', pct: 1, phase: 'process', reason: '' });
    } catch (e) {
      console.error('Background removal failed', e);
      const reason = (e && (e.message || String(e)) || 'error').slice(0, 120);
      setStatus({ state: 'error', pct: 0, phase: 'download', reason });
    }
  };

  useEffect(() => {
    if (bg.mode === 'remove' && !bg.cutout && status.state === 'idle') run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bg.mode, bg.cutout]);

  const thumbs = useMemo(() => {
    if (!bg.cutout) return {};
    const s = 132 / Math.max(bg.cutout.width, bg.cutout.height);
    const small = document.createElement('canvas');
    small.width = Math.round(bg.cutout.width * s); small.height = Math.round(bg.cutout.height * s);
    small.getContext('2d').drawImage(bg.cutout, 0, 0, small.width, small.height);
    const out = {};
    for (const g of BACKDROP_GROUPS) for (const it of g.items) out[it.id] = composite(small, it.id, { scale: bg.scale, offX: bg.offX, offY: bg.offY });
    return out;
  }, [bg.cutout, bg.scale, bg.offX, bg.offY]);

  const onPointerDown = (e) => {
    if (!bg.cutout) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    drag.current = { x: e.clientX, y: e.clientY, offX: bg.offX, offY: bg.offY, w: r.width, h: r.height };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const clamp = (v) => Math.max(-0.5, Math.min(0.5, v));
    setBg((b) => ({ ...b, offX: clamp(d.offX + (e.clientX - d.x) / d.w), offY: clamp(d.offY + (e.clientY - d.y) / d.h) }));
  };
  const onPointerUp = () => { drag.current = null; };

  const removing = bg.mode === 'remove';
  const ready = !removing || !!bg.cutout;

  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold">{t('bg.title')}</h2>
      <ChoiceCards
        name={t('bg.title')}
        value={bg.mode}
        cols="sm:grid-cols-2"
        onChange={(mode) => {
          if (mode === 'remove' && status.state === 'error') setStatus((s) => ({ ...s, state: 'idle' }));
          setBg((b) => ({ ...b, mode }));
        }}
        options={[
          { value: 'keep', title: t('bg.keepTitle'), desc: t('bg.keepDesc'), icon: '🖼️' },
          { value: 'remove', title: t('bg.removeTitle'), desc: t('bg.removeDesc'), icon: '✂️' },
        ]}
      />

      <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* Preview */}
        <div>
          <div
            className={`checker relative mx-auto overflow-hidden border border-line ${crop.shape && crop.shape !== 'rect' ? 'rounded-[50%]' : 'rounded-2xl'} ${removing && bg.cutout ? 'cursor-grab touch-none active:cursor-grabbing' : ''}`}
            style={{ aspectRatio: `${crop.canvas.width} / ${crop.canvas.height}`, maxWidth: 460 }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <CanvasView source={removing && !bg.cutout ? crop.canvas : preview} className="block h-full w-full" data-testid="bg-preview" />
            {removing && status.state === 'loading' && (
              <div className="absolute inset-0 grid place-items-center bg-white/75 p-6 backdrop-blur-sm">
                <div className="w-full max-w-xs text-center">
                  <Spinner className="mx-auto h-8 w-8 text-brand" />
                  <p className="mt-3 text-sm font-semibold" aria-live="polite">
                    {status.phase === 'download' ? t('bg.downloading', { pct: Math.round(status.pct * 100) }) : t('bg.processing')}
                  </p>
                  <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(status.pct * 100)}>
                    <div className={`h-full rounded-full bg-brand transition-all ${status.phase === 'process' ? 'animate-pulse' : ''}`} style={{ width: `${Math.max(4, status.pct * 100)}%` }} />
                  </div>
                  <p className="mt-3 text-xs text-muted">{t('bg.firstTime')}</p>
                </div>
              </div>
            )}
          </div>
          {removing && bg.cutout && <p className="mt-2 text-center text-xs text-muted">{t('bg.dragHint')}</p>}
        </div>

        {/* Controls */}
        <div className="min-w-0">
          {removing && status.state === 'error' && (
            <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <p>{t('bg.error', { reason: status.reason })}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="ghost" onClick={() => { setStatus((s) => ({ ...s, state: 'idle' })); run(); }}>{t('bg.retry')}</Button>
                <Button variant="dark" onClick={() => { setBg((b) => ({ ...b, mode: 'keep' })); setStatus((s) => ({ ...s, state: 'idle' })); }}>{t('bg.continueOriginal')}</Button>
              </div>
            </div>
          )}
          {removing && status.state === 'loading' && (
            <p className="rounded-2xl bg-sage-soft p-4 text-sm text-sage">{t('bg.firstTime')}</p>
          )}
          {!removing && (
            <div className="rounded-2xl bg-paper p-4 text-sm text-muted">{t('bg.keepDesc')}</div>
          )}
          {removing && bg.cutout && (
            <div className="space-y-4">
              {BACKDROP_GROUPS.map((g) => (
                <div key={g.id}>
                  <p className="mb-2 text-sm font-semibold">{t(`bg.groups.${g.id}`)}</p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {g.items.map((it) => {
                      const on = bg.backdrop === it.id;
                      return (
                        <button
                          key={it.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setBg((b) => ({ ...b, backdrop: it.id }))}
                          className={`group rounded-xl border-2 p-1 text-left transition ${on ? 'border-brand' : 'border-transparent hover:border-line'}`}
                          data-testid={`backdrop-${it.id}`}
                        >
                          <CanvasView source={thumbs[it.id]} className={`block aspect-square w-full object-cover ${crop.shape && crop.shape !== 'rect' ? 'rounded-[50%]' : 'rounded-lg'}`} />
                          <span className={`mt-1 block truncate text-[11px] leading-tight ${on ? 'font-semibold text-ink' : 'text-muted'}`}>{t(`bg.backdrops.${it.id}`)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div className="rounded-2xl border border-line p-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-semibold">{t('bg.adjust')}</p>
                  <button type="button" className="text-sm text-muted underline-offset-4 hover:underline" onClick={() => setBg((b) => ({ ...b, scale: 1, offX: 0, offY: 0 }))}>{t('bg.reset')}</button>
                </div>
                <div className="space-y-2">
                  <Slider label={t('bg.scale')} value={bg.scale} min={0.5} max={1.5} onChange={(scale) => setBg((b) => ({ ...b, scale }))} display={`${Math.round(bg.scale * 100)}%`} />
                  <Slider label={t('bg.posX')} value={bg.offX} min={-0.5} max={0.5} onChange={(offX) => setBg((b) => ({ ...b, offX }))} />
                  <Slider label={t('bg.posY')} value={bg.offY} min={-0.5} max={0.5} onChange={(offY) => setBg((b) => ({ ...b, offY }))} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <NavBar>
        <Button variant="ghost" onClick={onBack}>← {t('common.back')}</Button>
        <Button onClick={onNext} disabled={!ready} data-testid="next">{t('common.next')} →</Button>
      </NavBar>
    </div>
  );
}
