import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n/index.jsx';
import { Button, NavBar, Spinner, Segmented } from '../ui.jsx';
import { drawGridPreview, renderPbnOutline, drawPbnNumbers } from '../../lib/render.js';
import { drawSymbol, canvasAdapter } from '../../lib/symbols.js';
import { luminance, rgbToHex, tint } from '../../lib/color.js';
import { estimatePages } from '../../lib/layout.js';
import { EMPTY } from '../../lib/quantize.js';
import { usePayment, unlockPhoto, startCheckout, grantCredits, isDemoMode, PLANS } from '../../lib/payment.js';
import { shopLink } from '../../lib/shop.js';

function drawWatermark(ctx, w, h, text) {
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#C4543C';
  ctx.font = `700 ${Math.max(18, Math.round(w / 12))}px Helvetica, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 6);
  const step = Math.max(80, w / 4);
  for (let y = -h; y < h; y += step) {
    for (let x = -w; x < w; x += step * 2.4) ctx.fillText(text, x + ((y / step) % 2 ? step : 0), y);
  }
  ctx.restore();
}

function SymbolChip({ index, rgb, size = 26 }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    const dpr = window.devicePixelRatio || 1;
    c.width = size * dpr; c.height = size * dpr;
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    const fill = tint(rgb, 0.45);
    ctx.fillStyle = rgbToHex(...fill);
    ctx.fillRect(0, 0, size, size);
    const ink = luminance(...fill) < 0.25 ? '#fff' : '#1f2328';
    drawSymbol(canvasAdapter(ctx, ink), index, size / 2, size / 2, size * 0.7);
  }, [index, rgb, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} className="rounded border border-line" aria-hidden="true" />;
}

const Swatch = ({ rgb }) => <span className="inline-block h-6 w-6 rounded border border-black/10 align-middle" style={{ background: rgbToHex(...rgb) }} />;

function PatternViewer({ pattern, type, paid, t }) {
  const isPbn = type === 'pbn';
  const wrap = useRef(null);
  const canvas = useRef(null);
  const [fit, setFit] = useState(8);
  const [zoom, setZoom] = useState(null); // px per cell (grid) or per work px (pbn)
  const [showSym, setShowSym] = useState(true);
  const [showColor, setShowColor] = useState(true);
  const [info, setInfo] = useState('');

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth - 2;
      setFit(Math.max(isPbn ? 0.6 : 3, w / pattern.width));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pattern, isPbn]);

  const z = zoom ?? fit;
  const maxZ = isPbn ? 6 : 28;

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(pattern.width * z), H = Math.round(pattern.height * z);
    c.style.width = W + 'px';
    c.style.height = H + 'px';
    const ctx = c.getContext('2d');
    if (isPbn) {
      const s = z * dpr;
      const img = renderPbnOutline(pattern, { x: 0, y: 0, w: pattern.width, h: pattern.height }, s, { fill: showColor, fillAlpha: 0.85 });
      c.width = img.width; c.height = img.height;
      ctx.drawImage(img, 0, 0);
      drawPbnNumbers(ctx, pattern, s);
    } else {
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawGridPreview(ctx, pattern, z, { symbols: showSym, colors: showColor });
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (!paid) drawWatermark(ctx, c.width, c.height, t('preview.watermark'));
  }, [pattern, z, isPbn, showSym, showColor, paid, t]);

  const onMove = (e) => {
    const r = canvas.current.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * pattern.width);
    const y = Math.floor(((e.clientY - r.top) / r.height) * pattern.height);
    if (x < 0 || y < 0 || x >= pattern.width || y >= pattern.height) return;
    const idx = pattern.indices[y * pattern.width + x];
    if (idx === EMPTY) { setInfo(''); return; }
    const p = pattern.palette[idx];
    const label = isPbn ? `#${idx + 1} ${rgbToHex(...p.rgb)}` : `DMC ${p.code} – ${p.name}`;
    setInfo(isPbn ? label : t('preview.cellInfo', { c: x + 1, r: y + 1, label }));
  };

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-full border border-line bg-white">
          <button type="button" className="grid h-10 w-10 place-items-center text-xl font-semibold" aria-label={t('preview.zoomOut')} onClick={() => setZoom(Math.max(fit, z / 1.5))}>−</button>
          <span className="w-12 text-center text-xs tabular-nums text-muted">{Math.round((z / fit) * 100)}%</span>
          <button type="button" className="grid h-10 w-10 place-items-center text-xl font-semibold" aria-label={t('preview.zoomIn')} onClick={() => setZoom(Math.min(maxZ, z * 1.5))} data-testid="zoom-in">+</button>
        </div>
        {!isPbn && (
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-3 text-sm">
            <input type="checkbox" checked={showSym} onChange={(e) => setShowSym(e.target.checked)} className="accent-brand" />{t('preview.symbols')}
          </label>
        )}
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-3 text-sm">
          <input type="checkbox" checked={showColor} onChange={(e) => setShowColor(e.target.checked)} className="accent-brand" />{t('preview.colors')}
        </label>
      </div>
      <div ref={wrap} className="max-h-[70vh] overflow-auto rounded-2xl border border-line bg-white" style={{ overscrollBehavior: 'contain' }}>
        <canvas ref={canvas} className="block" onPointerMove={onMove} onPointerDown={onMove} data-testid="pattern-canvas" />
      </div>
      <p className="mt-1.5 min-h-5 text-xs text-muted" aria-live="polite">{info || t('preview.tapHint')}</p>
    </div>
  );
}

function Materials({ pattern, type, materials, t, lang }) {
  const [copied, setCopied] = useState(false);
  const isPbn = type === 'pbn';
  const kind = type === 'diamond' ? 'drill' : 'dmc';
  const anyShop = !isPbn && materials.rows.some((r) => shopLink(kind, r.code));
  const copy = async () => {
    let text;
    if (isPbn) text = materials.paints.map((p) => `- ${t(`paints.${p.id}`)}`).join('\n');
    else if (type === 'diamond') text = materials.rows.map((r) => `- DMC ${r.code} ${r.name}: ${r.drills}`).join('\n');
    else text = materials.rows.map((r) => `- DMC ${r.code} ${r.name}: ${r.skeins} × ${t('preview.col.skeins').toLowerCase()}`).join('\n');
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  };
  const th = 'px-2 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted';
  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold">{t(isPbn ? 'preview.materialsTitlePbn' : 'preview.materialsTitle')}</h3>
          <p className="text-sm text-muted">{t('preview.totals', { n: pattern.palette.length, count: materials.total.toLocaleString(lang) })}</p>
        </div>
        <Button variant="ghost" className="!min-h-10 !py-2 text-sm" onClick={copy}>{copied ? t('preview.copied') : t('preview.copyList')}</Button>
      </div>
      {isPbn && (
        <div className="mb-4 rounded-2xl bg-sage-soft/70 p-4">
          <p className="text-sm font-semibold">{t('preview.paintsNeeded')}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {materials.paints.map((p) => {
              const href = shopLink('paint', p.id);
              const chip = (
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm">
                  <Swatch rgb={p.rgb} />{t(`paints.${p.id}`)}
                </span>
              );
              return href ? <a key={p.id} href={href} target="_blank" rel="sponsored noopener">{chip}</a> : <span key={p.id}>{chip}</span>;
            })}
          </div>
          <p className="mt-2 text-xs text-muted">{t('preview.paintsNote')}</p>
        </div>
      )}
      <div className="overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[520px] text-sm" data-testid="materials">
          <thead className="bg-paper">
            {isPbn ? (
              <tr><th className={th}>{t('preview.col.number')}</th><th className={th}>{t('preview.col.color')}</th><th className={th}>{t('preview.col.mix')}</th><th className={`${th} text-right`}>{t('preview.col.area')}</th></tr>
            ) : (
              <tr>
                <th className={th}>{t('preview.col.symbol')}</th>
                <th className={th}>{t('preview.col.dmc')}</th>
                <th className={th}>{t('preview.col.name')}</th>
                <th className={th}>{t('preview.col.color')}</th>
                <th className={`${th} text-right`}>{t(type === 'diamond' ? 'preview.col.drills' : 'preview.col.stitches')}</th>
                {type !== 'diamond' && <th className={`${th} text-right`}>{t('preview.col.skeins')}</th>}
                {anyShop && <th className={th}>{t('preview.col.buy')}</th>}
              </tr>
            )}
          </thead>
          <tbody>
            {materials.rows.map((r) => (
              <tr key={r.index} className="border-t border-line">
                {isPbn ? (
                  <>
                    <td className="px-2 py-1.5 font-bold">{r.num}</td>
                    <td className="px-2 py-1.5"><span className="inline-flex items-center gap-2"><Swatch rgb={r.rgb} /><span className="font-mono text-xs text-muted">{rgbToHex(...r.rgb)}</span></span></td>
                    <td className="px-2 py-1.5">{r.recipe.parts.map((p) => `${p.parts} ${t(`paints.${p.paint}`)}`).join(' + ')}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{r.pct.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %</td>
                  </>
                ) : (
                  <>
                    <td className="px-2 py-1.5"><SymbolChip index={r.index} rgb={r.rgb} /></td>
                    <td className="px-2 py-1.5 font-semibold">{r.code}</td>
                    <td className="px-2 py-1.5">{r.name}</td>
                    <td className="px-2 py-1.5"><Swatch rgb={r.rgb} /></td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{(type === 'diamond' ? r.drills : r.count).toLocaleString(lang)}</td>
                    {type !== 'diamond' && <td className="px-2 py-1.5 text-right tabular-nums">{r.skeins}</td>}
                    {anyShop && <td className="px-2 py-1.5">{shopLink(kind, r.code) && <a className="text-brand underline" href={shopLink(kind, r.code)} target="_blank" rel="sponsored noopener">{t('preview.col.buy')}</a>}</td>}
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!isPbn && <p className="mt-2 text-xs text-muted">{t(type === 'diamond' ? 'preview.drillNote' : 'preview.skeinNote')}</p>}
    </section>
  );
}

function DemoModal({ plan, onConfirm, onCancel, t }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="demo-title">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
        <span className="rounded-full bg-sage-soft px-2.5 py-1 text-xs font-semibold text-sage">{t('unlock.demoBadge')}</span>
        <h3 id="demo-title" className="mt-3 text-lg font-semibold">{t('unlock.demoTitle')}</h3>
        <p className="mt-1 text-sm text-muted">{t('unlock.demoDesc')}</p>
        <p className="mt-4 text-2xl font-semibold">${PLANS[plan].price.toFixed(2)} <span className="text-sm font-normal text-muted">USD</span></p>
        <div className="mt-5 flex flex-col gap-2">
          <Button onClick={onConfirm} data-testid="demo-confirm">{t('unlock.demoConfirm')}</Button>
          <Button variant="ghost" onClick={onCancel}>{t('unlock.cancel')}</Button>
        </div>
      </div>
    </div>
  );
}

function SourceView({ source, round }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !source) return;
    c.width = source.width; c.height = source.height;
    c.getContext('2d').drawImage(source, 0, 0);
  }, [source]);
  return <canvas ref={ref} className={`block h-auto w-full border border-line ${round ? 'rounded-[50%]' : 'rounded-2xl'}`} />;
}

export default function StepPreview({ photoId, source, settings, update, pat, onBack, onReset }) {
  const { t, lang } = useI18n();
  const { credits, isPaid } = usePayment(photoId);
  const [demoPlan, setDemoPlan] = useState(null);
  const [msg, setMsg] = useState('');
  const [busyPdf, setBusyPdf] = useState(false);
  const { pattern, materials, busy } = pat;
  const demo = useMemo(() => isDemoMode(), []);
  const pages = pattern ? estimatePages(pattern, settings.type, settings.size) : 0;

  const buy = async (plan) => {
    setMsg('');
    try {
      const r = await startCheckout(plan);
      if (r === 'demo') setDemoPlan(plan);
      else if (r === 'unavailable') setMsg(t('unlock.unavailable'));
    } catch {
      setMsg(t('unlock.unavailable'));
    }
  };

  const confirmDemo = () => {
    grantCredits(PLANS[demoPlan].credits);
    unlockPhoto(photoId);
    setDemoPlan(null);
  };

  const download = async (paid) => {
    if (!pattern) return;
    setBusyPdf(true);
    setMsg('');
    try {
      const { generatePdf } = await import('../../lib/pdf.js');
      const blob = await generatePdf({ pattern, type: settings.type, size: settings.size, materials, paper: settings.paper, style: settings.style, paid, t, lang });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `photopattern-${settings.type}-${settings.size}${paid ? '' : '-preview'}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      console.error(e);
      setMsg(t('unlock.error'));
    } finally {
      setBusyPdf(false);
    }
  };

  return (
    <div>
      {/* Quick settings so the user can tweak without going back */}
      <div className="mb-4 grid gap-2 sm:flex sm:flex-wrap sm:items-center">
        <Segmented label={t('settings.typeTitle')} value={settings.type} onChange={(v) => update({ type: v })}
          options={['cross', 'pbn', 'diamond'].map((v) => ({ value: v, label: t(`settings.types.${v}.name`) }))} />
        <Segmented label={t('settings.sizeTitle')} value={settings.size} onChange={(v) => update({ size: v })}
          options={['small', 'medium', 'large'].map((v) => ({ value: v, label: t(`settings.sizes.${v}.name`) }))} />
        <Segmented label={t('settings.colorsTitle')} value={settings.colors} onChange={(v) => update({ colors: v })}
          options={[15, 25, 35].map((n) => ({ value: n, label: String(n) }))} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="order-2 lg:order-1">
          <p className="mb-2 text-sm font-semibold">{t('preview.processed')}</p>
          <div className="max-w-56 lg:max-w-none"><SourceView source={source} round={source?.__shape && source.__shape !== 'rect'} /></div>
        </div>
        <div className="order-1 min-w-0 lg:order-2">
          <p className="mb-2 text-sm font-semibold">{t('preview.pattern')}</p>
          {pattern && !busy ? (
            <PatternViewer pattern={pattern} type={settings.type} paid={isPaid} t={t} />
          ) : (
            <div className="grid aspect-square place-items-center rounded-2xl border border-line bg-paper">
              <span className="inline-flex items-center gap-2 text-sm text-muted"><Spinner />{t('preview.generating')}</span>
            </div>
          )}
        </div>
      </div>

      {/* Unlock / download */}
      <section className="mt-6 rounded-3xl border-2 border-brand/30 bg-brand-soft/40 p-5 sm:p-6" data-testid="unlock">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-xl">
            <h3 className="text-lg font-semibold">{t('unlock.title')}</h3>
            <p className="mt-1 text-sm text-muted">{isPaid ? t('unlock.paidDesc') : t('unlock.lockedDesc')}</p>
            <p className="mt-1 text-xs text-muted">{t('unlock.pagesInfo', { pages, paper: t(`settings.${settings.paper}`) })}</p>
          </div>
          {demo && <span className="rounded-full bg-sage-soft px-2.5 py-1 text-xs font-semibold text-sage">{t('unlock.demoBadge')}</span>}
        </div>
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          {isPaid ? (
            <Button onClick={() => download(true)} disabled={!pattern || busy || busyPdf} data-testid="download">
              {busyPdf ? <><Spinner />{t('preview.generating')}</> : <>⬇ {t('unlock.download')}</>}
            </Button>
          ) : credits > 0 ? (
            <Button onClick={() => unlockPhoto(photoId)} data-testid="use-credit">{t('unlock.useCredit')}</Button>
          ) : (
            <>
              <Button onClick={() => buy('single')} data-testid="buy-single">{t('unlock.single')}</Button>
              <Button variant="dark" onClick={() => buy('bundle')}>{t('unlock.bundle')}</Button>
            </>
          )}
          {!isPaid && (
            <Button variant="link" onClick={() => download(false)} disabled={!pattern || busy || busyPdf} data-testid="download-sample">
              {busyPdf ? t('preview.generating') : t('unlock.downloadSample')}
            </Button>
          )}
        </div>
        {credits > 0 && <p className="mt-2 text-xs text-muted">{t('unlock.credits', { n: credits })}</p>}
        <p className="mt-3 text-xs text-muted">{t('unlock.secure')}</p>
        {msg && <p role="alert" className="mt-3 rounded-lg bg-white px-3 py-2 text-sm">{msg}</p>}
      </section>

      {pattern && materials && !busy && <Materials pattern={pattern} type={settings.type} materials={materials} t={t} lang={lang} />}

      <NavBar>
        <Button variant="ghost" onClick={onBack}>← {t('common.back')}</Button>
        <Button variant="link" onClick={onReset}>{t('common.startOver')}</Button>
      </NavBar>

      {demoPlan && <DemoModal plan={demoPlan} onConfirm={confirmDemo} onCancel={() => setDemoPlan(null)} t={t} />}
    </div>
  );
}
