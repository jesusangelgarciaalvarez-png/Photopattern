import { useCallback, useEffect, useRef, useState } from 'react';
import Cropper from 'react-easy-crop';
import { useI18n } from '../../i18n/index.jsx';
import { Button, Slider, NavBar, Spinner } from '../ui.jsx';
import { OPEN_UPLOAD, OPEN_DESIGNS } from '../../lib/events.js';
import { funnel } from '../../lib/funnel.js';
import { makeCropCanvas, photoFromBlob } from '../../lib/storage.js';
import DesignCatalog, { pickDesign } from '../DesignCatalog.jsx';

const SHAPES = [
  { id: 'square', aspect: 1, shape: 'rect' },
  { id: 'portrait45', aspect: 4 / 5, shape: 'rect' },
  { id: 'portrait34', aspect: 3 / 4, shape: 'rect' },
  { id: 'round', aspect: 1, shape: 'round' },
  { id: 'oval', aspect: 4 / 5, shape: 'oval' },
];

function ShapeIcon({ s }) {
  const w = 22 * Math.min(1, s.aspect), h = 22 * Math.min(1, 1 / s.aspect);
  const x = 14 - w / 2, y = 14 - h / 2;
  return (
    <svg viewBox="0 0 28 28" className="h-7 w-7" aria-hidden="true">
      {s.shape === 'rect'
        ? <rect x={x} y={y} width={w} height={h} rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
        : <ellipse cx="14" cy="14" rx={w / 2} ry={h / 2} fill="none" stroke="currentColor" strokeWidth="2" />}
    </svg>
  );
}

function ShapePicker({ value, onChange, label, t }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-5 gap-1.5">
      {SHAPES.map((s) => {
        const on = s.id === value;
        return (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(s.id)}
            data-testid={`shape-${s.id}`}
            className={`flex flex-col items-center gap-1 rounded-xl border-2 px-1 py-2 text-center transition ${on ? 'border-brand bg-brand-soft/50 text-ink' : 'border-line bg-white text-muted hover:border-ink/30'}`}
          >
            <ShapeIcon s={s} />
            <span className="text-[11px] leading-tight font-semibold">{t(`upload.${s.id}`)}</span>
          </button>
        );
      })}
    </div>
  );
}
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function StepUpload({ photo, setPhoto, crop, onDone }) {
  const { t } = useI18n();
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const [loading, setLoading] = useState(false);
  const [shapeId, setShapeId] = useState(crop?.shapeId || 'square');
  const shapeDef = SHAPES.find((s) => s.id === shapeId) || SHAPES[0];
  const aspect = shapeDef.aspect;
  const [pos, setPos] = useState(crop?.position || { x: 0, y: 0 });
  const [zoom, setZoom] = useState(crop?.zoom || 1);
  const area = useRef(crop?.area || null);
  const input = useRef(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  // Big buttons of the ad landing (Hero) open the picker / catalog right here.
  useEffect(() => {
    if (photo) return undefined;
    const up = (e) => { e.preventDefault(); input.current?.click(); };
    const des = (e) => { e.preventDefault(); setCatalogOpen(true); };
    window.addEventListener(OPEN_UPLOAD, up);
    window.addEventListener(OPEN_DESIGNS, des);
    return () => { window.removeEventListener(OPEN_UPLOAD, up); window.removeEventListener(OPEN_DESIGNS, des); };
  }, [photo]);

  const accept = useCallback(async (blob, extra = {}) => {
    setError('');
    if (!blob || !TYPES.includes(blob.type)) { setError(t('upload.errorType')); return; }
    setLoading(true);
    try {
      const p = await photoFromBlob(blob, extra);
      funnel('photo_loaded');
      setPos({ x: 0, y: 0 });
      setZoom(1);
      setPhoto(p);
    } catch {
      setError(t('upload.errorLoad'));
    } finally {
      setLoading(false);
    }
  }, [setPhoto, t]);

  const sample = async () => {
    setLoading(true);
    try {
      const res = await fetch('/sample-cat.jpg');
      await accept(await res.blob(), { sample: true });
    } catch {
      setError(t('upload.errorLoad'));
      setLoading(false);
    }
  };

  const finish = () => {
    const a = area.current;
    if (!a || !photo) return;
    const c = makeCropCanvas(photo.img, a, photo.id);
    onDone({ canvas: c, aspect, shapeId, shape: shapeDef.shape, area: a, zoom, position: pos });
  };

  if (!photo) {
    return (
      <div>
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); accept(e.dataTransfer.files?.[0]); }}
          className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-10 text-center transition sm:py-16 ${drag ? 'border-brand bg-brand-soft/60' : 'border-line bg-paper/50'}`}
        >
          <div className="mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-white text-brand shadow-sm">
            {loading ? <Spinner className="h-7 w-7" /> : (
              <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M4 16.5V18a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1.5M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </div>
          <p className="text-lg font-semibold">{drag ? t('upload.dropActive') : t('upload.dropTitle')}</p>
          <p className="mt-1 text-sm text-muted">{t('upload.formats')}</p>
          <div className="mt-5 flex w-full max-w-sm flex-col items-stretch gap-2.5 sm:max-w-none sm:flex-row sm:justify-center">
            <Button onClick={() => input.current?.click()} disabled={loading}>{t('upload.choose')}</Button>
            <span className="self-center text-sm text-muted">{t('upload.or')}</span>
            <Button variant="ghost" onClick={sample} disabled={loading} data-testid="sample">{t('upload.sample')}</Button>
          </div>
          <button
            type="button"
            onClick={() => setCatalogOpen(true)}
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-soft px-4 text-sm font-semibold text-brand hover:bg-brand-soft/70"
            data-testid="open-catalog"
          >
            🖼️ {t('catalog.choose')} <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] text-white">{t('catalog.weekly')}</span>
          </button>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            data-testid="file-input"
            onChange={(e) => { accept(e.target.files?.[0]); e.target.value = ''; }}
          />
          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        </div>
        <p className="mt-3 text-center text-sm text-muted">{t('upload.tip')}</p>
        {catalogOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={t('catalog.title')} onClick={() => setCatalogOpen(false)}>
            <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-paper p-4 shadow-xl sm:rounded-3xl sm:p-6" onClick={(e) => e.stopPropagation()}>
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">{t('catalog.title')}</h3>
                  <p className="text-sm text-muted">{t('catalog.subtitle')}</p>
                </div>
                <button type="button" onClick={() => setCatalogOpen(false)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl hover:bg-white" aria-label={t('catalog.close')}>×</button>
              </div>
              <DesignCatalog compact onPick={(d) => { setCatalogOpen(false); pickDesign(d); }} />
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="grid gap-5 md:grid-cols-[1fr_300px]">
        <div>
          <h2 className="text-lg font-semibold">{t('upload.cropTitle')}</h2>
          <p className="mb-3 text-sm text-muted">{t('upload.cropHint')}</p>
          <div className="relative h-[min(52vh,420px)] min-h-64 overflow-hidden rounded-2xl bg-ink sm:h-[min(62vh,460px)] sm:min-h-72">
            <Cropper
              image={photo.url}
              crop={pos}
              zoom={zoom}
              aspect={aspect}
              minZoom={1}
              maxZoom={4}
              onCropChange={setPos}
              onZoomChange={setZoom}
              onCropComplete={(_, px) => { area.current = px; }}
              objectFit="contain"
              cropShape={shapeDef.shape === 'rect' ? 'rect' : 'round'}
              showGrid
            />
          </div>
        </div>
        <div className="flex flex-col gap-5 md:pt-14">
          <div>
            <p className="mb-2 text-sm font-medium">{t('upload.aspect')}</p>
            <ShapePicker label={t('upload.aspect')} value={shapeId} onChange={setShapeId} t={t} />
          </div>
          <Slider label={t('upload.zoom')} value={zoom} min={1} max={4} step={0.01} onChange={setZoom} display={`${zoom.toFixed(1)}×`} />
          <Button variant="link" className="self-start !px-0" onClick={() => setPhoto(null)}>{t('upload.change')}</Button>
        </div>
      </div>
      <NavBar sticky>
        <span />
        <Button onClick={finish} data-testid="next">{t('common.next')} →</Button>
      </NavBar>
    </div>
  );
}
