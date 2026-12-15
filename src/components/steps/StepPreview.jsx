import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n/index.jsx';
import MessageEditor from '../MessageEditor.jsx';
import { hasMessage } from '../../lib/text.js';
import { DOWNLOADED } from '../InstallApp.jsx';
import { Button, NavBar, Spinner, Segmented } from '../ui.jsx';
import { drawGridPreview, renderPbnOutline, drawPbnNumbers } from '../../lib/render.js';
import { drawSymbol, canvasAdapter } from '../../lib/symbols.js';
import { luminance, rgbToHex, tint } from '../../lib/color.js';
import { estimatePages, hasGift } from '../../lib/layout.js';
import { EMPTY } from '../../lib/quantize.js';
import { renderRealistic, shareImage } from '../../lib/realistic.js';
import { similarDmc, mergeTargets, colorKey } from '../../lib/edits.js';
import { fabricToBuy, patternDifficulty } from '../../lib/materials.js';
import { LevelDots } from '../DesignCatalog.jsx';
import { usePayment, unlockPhoto, startCheckout, grantCredits, isDemoMode, PLANS } from '../../lib/payment.js';
import { shopLink, kitLinks, pickStore, storeInfo, hasAffiliate, SHOP_ON, lucasCart } from '../../lib/shop.js';
import ShoppingAssistant from '../ShoppingAssistant.jsx';
import { track } from '../../lib/catalogStats.js';
import { mxnApprox, fmtUsd } from '../../lib/price.js';
import { funnel } from '../../lib/funnel.js';
import { KITS, kitsVisible } from '../../lib/kits.js';
import KitOffer from '../KitOffer.jsx';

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

function PatternViewer({ pattern, type, paid, t, drill }) {
  const isPbn = type === 'pbn';
  const wrap = useRef(null);
  const canvas = useRef(null);
  const [fit, setFit] = useState(8);
  const [zoom, setZoom] = useState(null); // px per cell (grid) or per work px (pbn)
  const [showSym, setShowSym] = useState(true);
  const [showColor, setShowColor] = useState(true);
  const [info, setInfo] = useState('');
  const [view, setView] = useState('chart');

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
    if (view === 'real') {
      const img = renderRealistic(pattern, type, isPbn ? z * dpr : Math.max(3, z * dpr), { drill });
      c.width = img.width; c.height = img.height;
      ctx.drawImage(img, 0, 0);
    } else if (isPbn) {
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
  }, [pattern, z, isPbn, showSym, showColor, paid, t, view, type, drill]);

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
        <Segmented
          label={t('preview.pattern')}
          value={view}
          onChange={setView}
          options={[{ value: 'chart', label: t('preview.viewChart') }, { value: 'real', label: t('preview.viewReal') }]}
        />
        <div className="flex items-center rounded-full border border-line bg-white">
          <button type="button" className="grid h-10 w-10 place-items-center text-xl font-semibold" aria-label={t('preview.zoomOut')} onClick={() => setZoom(Math.max(fit, z / 1.5))}>−</button>
          <span className="w-12 text-center text-xs tabular-nums text-muted">{Math.round((z / fit) * 100)}%</span>
          <button type="button" className="grid h-10 w-10 place-items-center text-xl font-semibold" aria-label={t('preview.zoomIn')} onClick={() => setZoom(Math.min(maxZ, z * 1.5))} data-testid="zoom-in">+</button>
        </div>
        {!isPbn && view === 'chart' && (
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-3 text-sm">
            <input type="checkbox" checked={showSym} onChange={(e) => setShowSym(e.target.checked)} className="accent-brand" />{t('preview.symbols')}
          </label>
        )}
        {view === 'chart' && <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-3 text-sm">
          <input type="checkbox" checked={showColor} onChange={(e) => setShowColor(e.target.checked)} className="accent-brand" />{t('preview.colors')}
        </label>}
      </div>
      {/* No overscroll containment: a finger sliding over the pattern must
          still scroll the page on phones (it used to "stop" the page there). */}
      <div ref={wrap} className="max-h-[70vh] overflow-auto rounded-2xl border border-line bg-white">
        <canvas ref={canvas} className="block" onPointerMove={onMove} onPointerDown={onMove} data-testid="pattern-canvas" />
      </div>
      <p className="mt-1.5 min-h-5 text-xs text-muted" aria-live="polite">{info || t('preview.tapHint')}</p>
    </div>
  );
}

function Materials({ pattern, type, materials, settings, t, lang, onEdit, editsCount, onUndo }) {
  const [copied, setCopied] = useState(false);
  const [shopping, setShopping] = useState(false);
  const isPbn = type === 'pbn';
  const kind = type === 'diamond' ? 'drill' : 'dmc';
  const store = useMemo(() => pickStore(lang), [lang]);
  const anyShop = !isPbn && materials.rows.some((r) => shopLink(kind, r.code, store));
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
        <div className="flex flex-wrap gap-2">
          {editsCount > 0 && (
            <Button variant="ghost" className="!min-h-10 !py-2 text-sm" onClick={onUndo} data-testid="undo-edits">
              ↺ {t('preview.undoEdits')} ({editsCount})
            </Button>
          )}
          <Button variant="ghost" className="!min-h-10 !py-2 text-sm" onClick={copy}>{copied ? t('preview.copied') : t('preview.copyList')}</Button>
        </div>
      </div>
      {!isPbn && (() => {
        const f = fabricToBuy(pattern, type, settings);
        const fmt = (n) => n.toLocaleString(lang);
        return (
          <p className="mb-3 rounded-xl bg-paper px-3 py-2 text-sm" data-testid="fabric-buy">
            🧺 {type === 'diamond'
              ? t('preview.canvasBuy', { w: fmt(f.cm[0]), h: fmt(f.cm[1]), wi: fmt(f.in[0]), hi: fmt(f.in[1]), bags: fmt(materials.bags) })
              : `${t('preview.fabricBuy', { ct: settings.fabric, w: fmt(f.cm[0]), h: fmt(f.cm[1]), wi: fmt(f.in[0]), hi: fmt(f.in[1]) })} ${t('preview.skeinsTotal', { n: fmt(materials.skeins) })}.`}
          </p>
        );
      })()}
      {isPbn && (
        <div className="mb-4 rounded-2xl bg-sage-soft/70 p-4">
          <p className="text-sm font-semibold">{t('preview.paintsNeeded')}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {materials.paints.map((p) => {
              const href = shopLink('paint', p.id, store);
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
      {isPbn && (
        <div className="mb-4 rounded-2xl border border-line bg-white p-4" data-testid="pbn-surface">
          <p className="text-sm font-semibold">🖌️ {t('kit.surfaceTitle')}</p>
          <ul className="mt-2 space-y-1.5 text-sm">
            <li>✅ <b>{t('kit.surface1Title')}</b> {t('kit.surface1')}</li>
            <li>⭐ <b>{t('kit.surface2Title')}</b> {t('kit.surface2')}</li>
            <li>🏪 <b>{t('kit.surface3Title')}</b> {t('kit.surface3')}</li>
          </ul>
        </div>
      )}
      {type === 'cross' && (() => {
        const lc = lucasCart(materials.rows, settings.fabric);
        if (!lc) return null;
        return (
          <div className="mb-4 rounded-2xl border-2 border-sage/40 bg-sage-soft/50 p-4" data-testid="lucas-cart">
            <p className="font-semibold">🧺 {t('lucas.title')}</p>
            <p className="mt-1 text-sm text-muted">{t('lucas.desc', { added: lc.added, total: lc.total, ct: settings.fabric, price: lc.estimate.toLocaleString(lang, { style: 'currency', currency: 'USD' }) })}</p>
            <a href={lc.href} target="_blank" rel="sponsored noopener" className="mt-3 inline-flex min-h-12 items-center justify-center rounded-full bg-sage px-5 py-2.5 text-center font-semibold text-white hover:opacity-90" data-testid="lucas-cart-link">
              {t('lucas.cta')} ↗
            </a>
            {lc.missing.length > 0 && (
              <p className="mt-2 text-xs text-muted">{t('lucas.missing', { n: lc.missing.length, codes: lc.missing.slice(0, 12).join(', ') + (lc.missing.length > 12 ? '…' : '') })}</p>
            )}
            <p className="mt-1 text-xs text-muted">{t('lucas.note')}</p>
          </div>
        );
      })()}
      {SHOP_ON && (
        <div className="mb-4 rounded-2xl border border-line bg-paper p-4" data-testid="shop-kit">
          <Button className="mb-3 w-full sm:w-auto" onClick={() => setShopping(true)} data-testid="shop-open">🛒 {t('shopAssist.cta')}</Button>
          {shopping && <ShoppingAssistant type={type} materials={materials} settings={settings} store={store} t={t} lang={lang} onClose={() => setShopping(false)} />}
          <p className="text-sm font-semibold">{t('kit.title')}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {kitLinks(type, store, { fabric: settings.fabric }).map((k) => (
              <a key={k.id} href={k.href} target="_blank" rel="sponsored noopener" className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-sm font-medium hover:border-brand">
                {t(`kit.items.${k.id}`)} <span aria-hidden="true" className="text-muted">↗</span>
              </a>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">
            {t(isPbn ? 'kit.notePbn' : type === 'diamond' ? 'kit.noteDiamond' : 'kit.noteCross', { store: storeInfo(store).host.replace('www.', '') })}
            {hasAffiliate(store) && ` ${t('kit.affiliate')}`}
          </p>
        </div>
      )}
      {/* Phone: compact cards */}
      <ul className="divide-y divide-line rounded-2xl border border-line bg-white sm:hidden" data-testid="materials-mobile">
        {materials.rows.map((r) => (
          <li key={r.index} className="flex items-center gap-3 px-3 py-2.5">
            {isPbn
              ? <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-paper text-sm font-bold">{r.num}</span>
              : <SymbolChip index={r.index} rgb={r.rgb} />}
            <Swatch rgb={r.rgb} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{isPbn ? rgbToHex(...r.rgb) : `${r.code} · ${r.name}`}</span>
              <span className="block truncate text-xs text-muted">
                {isPbn
                  ? `${r.recipe.parts.map((p) => `${p.parts} ${t(`paints.${p.paint}`)}`).join(' + ')} · ${r.pct.toLocaleString(lang, { maximumFractionDigits: 1 })} %`
                  : type === 'diamond'
                    ? `${r.drills.toLocaleString(lang)} ${t('pdf.drills')}`
                    : `${r.count.toLocaleString(lang)} ${t('pdf.stitches')} · ${r.skeins} ${t('preview.col.skeins').toLowerCase()}`}
              </span>
            </span>
            {!isPbn && anyShop && (
              <a className="shrink-0 rounded-full border border-line px-3 py-2 text-xs font-semibold" href={shopLink(kind, r.code, store)} target="_blank" rel="sponsored noopener" aria-label={`${t('preview.col.buy')} DMC ${r.code}`}>🛒</a>
            )}
            <button type="button" className="shrink-0 rounded-full border border-line px-3 py-2 text-xs font-semibold" onClick={() => onEdit(r.index)}>✎ {t('preview.edit')}</button>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-2xl border border-line sm:block">
        <table className="w-full min-w-[520px] text-sm" data-testid="materials">
          <thead className="bg-paper">
            {isPbn ? (
              <tr><th className={th}>{t('preview.col.number')}</th><th className={th}>{t('preview.col.color')}</th><th className={th}>{t('preview.col.mix')}</th><th className={`${th} text-right`}>{t('preview.col.area')}</th><th className={th}><span className="sr-only">{t('preview.edit')}</span></th></tr>
            ) : (
              <tr>
                <th className={th}>{t('preview.col.symbol')}</th>
                <th className={th}>{t('preview.col.dmc')}</th>
                <th className={th}>{t('preview.col.name')}</th>
                <th className={th}>{t('preview.col.color')}</th>
                <th className={`${th} text-right`}>{t(type === 'diamond' ? 'preview.col.drills' : 'preview.col.stitches')}</th>
                {type !== 'diamond' && <th className={`${th} text-right`}>{t('preview.col.skeins')}</th>}
                {anyShop && <th className={th}>{t('preview.col.buy')}</th>}
                <th className={th}><span className="sr-only">{t('preview.edit')}</span></th>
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
                    <td className="px-2 py-1.5 text-right"><button type="button" className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold hover:border-ink/40" onClick={() => onEdit(r.index)} data-testid={`edit-${r.index}`}>✎ {t('preview.edit')}</button></td>
                  </>
                ) : (
                  <>
                    <td className="px-2 py-1.5"><SymbolChip index={r.index} rgb={r.rgb} /></td>
                    <td className="px-2 py-1.5 font-semibold">{r.code}</td>
                    <td className="px-2 py-1.5">{r.name}</td>
                    <td className="px-2 py-1.5"><Swatch rgb={r.rgb} /></td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{(type === 'diamond' ? r.drills : r.count).toLocaleString(lang)}</td>
                    {type !== 'diamond' && <td className="px-2 py-1.5 text-right tabular-nums">{r.skeins}</td>}
                    {anyShop && <td className="px-2 py-1.5">{shopLink(kind, r.code, store) && <a className="text-brand underline" href={shopLink(kind, r.code, store)} target="_blank" rel="sponsored noopener">{t('preview.col.buy')}</a>}</td>}
                    <td className="px-2 py-1.5 text-right"><button type="button" className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold hover:border-ink/40" onClick={() => onEdit(r.index)} data-testid={`edit-${r.index}`}>✎ {t('preview.edit')}</button></td>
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

function EditSheet({ pattern, type, index, onReplace, onMerge, onClose, t, lang }) {
  const p = pattern.palette[index];
  const isPbn = type === 'pbn';
  const label = isPbn ? `#${index + 1}` : `DMC ${p.code}`;
  const similar = useMemo(() => (isPbn ? [] : similarDmc(p.lab, new Set([p.code]), 8)), [p, isPbn]);
  const targets = useMemo(() => mergeTargets(pattern, index).slice(0, 8), [pattern, index]);
  const d = (x) => x.toLocaleString(lang, { maximumFractionDigits: 1 });
  useEffect(() => {
    const on = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [onClose]);
  const Row = ({ rgb, title, sub, onClick, testid }) => (
    <button type="button" onClick={onClick} data-testid={testid}
      className="flex w-full items-center gap-3 rounded-xl border border-line bg-white px-3 py-2 text-left hover:border-brand">
      <Swatch rgb={rgb} />
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{title}</span><span className="block text-xs text-muted">{sub}</span></span>
      <span className="text-brand" aria-hidden="true">→</span>
    </button>
  );
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="edit-title" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-paper p-5 shadow-xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <h3 id="edit-title" className="flex items-center gap-2 text-lg font-semibold"><Swatch rgb={p.rgb} />{t('preview.editTitle', { label })}</h3>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full text-xl hover:bg-white" aria-label={t('common.close')}>×</button>
        </div>
        {!isPbn && (
          <>
            <p className="mt-4 mb-2 text-sm font-semibold">{t('preview.replaceWith')}</p>
            <div className="grid gap-1.5">
              {similar.map((s) => (
                <Row key={s.code} rgb={s.rgb} title={`DMC ${s.code} – ${s.name}`} sub={t('preview.difference', { d: d(s.deltaE) })}
                  onClick={() => onReplace(s.code)} testid={`replace-${s.code}`} />
              ))}
            </div>
          </>
        )}
        {targets.length > 0 && (
          <>
            <p className="mt-5 mb-2 text-sm font-semibold">{t('preview.mergeInto')}</p>
            <div className="grid gap-1.5">
              {targets.map((s) => (
                <Row key={s.index} rgb={s.rgb} title={isPbn ? `#${s.index + 1}` : `DMC ${s.code} – ${s.name}`} sub={t('preview.difference', { d: d(s.deltaE) })}
                  onClick={() => onMerge(colorKey(s))} testid={`merge-${s.index}`} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function GiftForm({ gift, setGift, t }) {
  const field = 'mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[15px] focus:border-brand focus:outline-none';
  return (
    <details className="group mt-4 rounded-2xl border border-line bg-white p-4" open={!!(gift.to || gift.from || gift.message)}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden" data-testid="gift-toggle">
        <span>🎁 {t('gift.title')} <span className="block text-sm font-normal text-muted">{t('gift.desc')}</span></span>
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-paper text-lg transition group-open:rotate-45" aria-hidden="true">+</span>
      </summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">{t('gift.to')}
          <input className={field} maxLength={40} value={gift.to} placeholder={t('gift.toPh')} onChange={(e) => setGift((g) => ({ ...g, to: e.target.value }))} data-testid="gift-to" />
        </label>
        <label className="text-sm font-medium">{t('gift.from')}
          <input className={field} maxLength={40} value={gift.from} placeholder={t('gift.fromPh')} onChange={(e) => setGift((g) => ({ ...g, from: e.target.value }))} data-testid="gift-from" />
        </label>
        <label className="text-sm font-medium sm:col-span-2">{t('gift.message')}
          <textarea className={`${field} min-h-20`} maxLength={240} value={gift.message} placeholder={t('gift.messagePh')} onChange={(e) => setGift((g) => ({ ...g, message: e.target.value }))} data-testid="gift-message" />
        </label>
      </div>
    </details>
  );
}

/** What you get, before leaving for Stripe (owner: "no explica nada, se va directo al cobro"). */
// "Would you buy a ready-to-make kit?" – only an anonymous counter (kit_<type>)
// to measure demand before we sell physical kits. No form, no personal data.
const KIT_PRICE = { cross: { mxn: 1299, usd: 69.99 }, pbn: { mxn: 699, usd: 39.99 }, diamond: { mxn: 699, usd: 39.99 } };
function KitInterest({ type, t, lang }) {
  const [sent, setSent] = useState(false);
  const p = KIT_PRICE[type] || KIT_PRICE.cross;
  const price = mxnApprox(1, lang) ? t('kitInterest.priceMxn', { n: p.mxn.toLocaleString('es-MX') }) : fmtUsd(p.usd, lang);
  return (
    <section className="mt-4 rounded-3xl border border-line bg-paper p-5 sm:p-6" data-testid="kit-interest">
      <h3 className="text-lg font-semibold">📦 {t('kitInterest.title')}</h3>
      <p className="mt-1 text-sm text-muted">{t(`kitInterest.desc.${type}`)}</p>
      {sent ? (
        <p role="status" className="mt-3 rounded-xl bg-sage-soft/60 px-3 py-2 text-sm" data-testid="kit-thanks">{t('kitInterest.thanks')}</p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button variant="dark" onClick={() => { funnel(`kit_${type}`); setSent(true); }} data-testid="kit-want">{t('kitInterest.cta', { price })}</Button>
          <span className="text-xs text-muted">{t('kitInterest.soon')}</span>
        </div>
      )}
    </section>
  );
}

function BuyModal({ plan, price, onContinue, onCancel, t, isPbn = false }) {
  const points = t(`unlock.buy.${plan}.points`);
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/40 p-0 sm:place-items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="buy-title" onClick={onCancel}>
      <div className="w-full max-w-md rounded-t-3xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()} data-testid="buy-modal">
        <h3 id="buy-title" className="text-lg font-semibold">{t(`unlock.buy.${plan}.title`)}</h3>
        <p className="mt-1 text-2xl font-semibold">{price}</p>
        <ul className="mt-4 space-y-2 text-sm">
          {points.map((x) => <li key={x} className="flex gap-2"><span className="text-sage" aria-hidden="true">✓</span>{x}</li>)}
        </ul>
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm" data-testid="buy-not-included">{t('unlock.buy.notIncluded')}</p>
        {isPbn && <p className="mt-2 rounded-xl bg-sage-soft/60 px-3 py-2 text-sm" data-testid="buy-pbn-how">{t('unlock.buy.pbnHow')}</p>}
        <p className="mt-2 rounded-xl bg-paper px-3 py-2 text-xs text-muted">🔒 {t('unlock.buy.stripe')}</p>
        <div className="mt-5 flex flex-col gap-2">
          <Button onClick={onContinue} data-testid="buy-continue">{t('unlock.buy.continue')} →</Button>
          <Button variant="ghost" onClick={onCancel}>{t('unlock.cancel')}</Button>
        </div>
      </div>
    </div>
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

export default function StepPreview({ photoId, designId, source, settings, update, pat, edits, setEdits, gift, setGift, onBack, onReset }) {
  const { t, lang } = useI18n();
  const { credits, isPaid } = usePayment(photoId);
  const [demoPlan, setDemoPlan] = useState(null);
  const [askPlan, setAskPlan] = useState(null);
  const [msg, setMsg] = useState('');
  const [busyPdf, setBusyPdf] = useState(false);
  const [editing, setEditing] = useState(null);
  const { pattern, materials, busy } = pat;
  const demo = useMemo(() => isDemoMode(), []);
  const pages = pattern ? estimatePages(pattern, settings, gift) : 0;

  const share = async () => {
    if (!pattern) return;
    const blob = await shareImage(pattern, settings.type, { drill: settings.drill });
    const file = new File([blob], 'photopattern.png', { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'PhotoPattern' }); return; }
    } catch { /* user cancelled or unsupported – fall back to download */ }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'photopattern.png';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const editKeyOf = (i) => colorKey(pattern.palette[i]);
  // " (≈ MX$90)" after a USD price for visitors in Mexico.
  const mxn = (usd) => { const v = mxnApprox(usd, lang); return v ? <> <span className="whitespace-nowrap">({t('price.mxn', { n: v })})</span></> : null; };

  // Pay buttons first explain what is included; Stripe opens from the sheet.
  const buy = (plan) => {
    funnel(plan === 'bundle' ? 'buy_bundle' : 'buy_single');
    setAskPlan(plan);
  };
  const goPay = async (plan) => {
    setAskPlan(null);
    funnel('to_checkout');
    setMsg('');
    try {
      const r = await startCheckout(plan, { lang, photoId, designId });
      if (r === 'demo') setDemoPlan(plan);
      else if (r === 'unavailable') setMsg(t('unlock.unavailable'));
    } catch {
      setMsg(t('unlock.unavailable'));
    }
  };

  const confirmDemo = () => {
    grantCredits(PLANS[demoPlan].credits);
    if (unlockPhoto(photoId)) track(designId, 'purchase');
    setDemoPlan(null);
  };

  const download = async (paid) => {
    if (!pattern) return;
    setBusyPdf(true);
    setMsg('');
    try {
      const { generatePdf } = await import('../../lib/pdf.js');
      const blob = await generatePdf({ pattern, type: settings.type, settings, materials, paper: settings.paper, style: settings.style, gift: hasGift(gift) ? gift : null, paid, t, lang });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `photopattern-${settings.type}-${settings.size}${paid ? '' : '-preview'}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      window.dispatchEvent(new Event(DOWNLOADED));
      if (!paid) funnel('sample_pdf');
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
          options={['small', 'medium', 'large', 'custom'].map((v) => ({ value: v, label: t(`settings.sizes.${v}.name`) }))} />
        <Segmented label={t('settings.colorsTitle')} value={settings.colors} onChange={(v) => update({ colors: v })}
          options={(settings.type === 'pbn' ? [15, 25, 35] : [15, 25, 35, 50, 70, 90]).map((n) => ({ value: n, label: String(n) }))} />
      </div>

      <details className="mb-4 rounded-2xl border border-line bg-white p-3 sm:p-4" open={hasMessage(settings.message) || undefined} data-testid="message-details">
        <summary className="cursor-pointer font-semibold">✏️ {t('message.title')} <span className="text-sm font-normal text-muted">– {t('message.short')}</span></summary>
        <div className="mt-3"><MessageEditor settings={settings} update={update} t={t} compact pattern={pattern} /></div>
      </details>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="order-2 lg:order-1">
          <p className="mb-2 text-sm font-semibold">{t('preview.processed')}</p>
          <div className="max-w-56 lg:max-w-none"><SourceView source={source} round={source?.__shape && source.__shape !== 'rect'} /></div>
          <Button variant="ghost" className="mt-3 w-full !min-h-10 !py-2 text-sm sm:w-auto" onClick={share} disabled={!pattern || busy} data-testid="share">
            📤 {t('preview.share')}
          </Button>
        </div>
        <div className="order-1 min-w-0 lg:order-2">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">{t('preview.pattern')}</p>
            {pattern && !busy && (() => {
              const lv = patternDifficulty(pattern, settings.type);
              return <span className="inline-flex items-center gap-2 rounded-full bg-paper px-3 py-1 text-xs font-semibold"><LevelDots level={lv} />{t('settings.patternLevel', { level: t(`catalog.levels.${lv}`) })}</span>;
            })()}
          </div>
          {pattern && !busy ? (
            <PatternViewer pattern={pattern} type={settings.type} paid={isPaid} t={t} drill={settings.drill} />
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
            <Button onClick={() => { if (unlockPhoto(photoId)) track(designId, 'purchase'); }} data-testid="use-credit">{t('unlock.useCredit')}</Button>
          ) : (
            <>
              <Button onClick={() => buy('single')} data-testid="buy-single"><span>{t('unlock.single', { price: fmtUsd(PLANS.single.price, lang) })}{mxn(PLANS.single.price)}</span></Button>
              <Button variant="dark" onClick={() => buy('bundle')} data-testid="buy-bundle">
                <span className="flex flex-col leading-tight">
                  <span>{t('unlock.bundle', { price: fmtUsd(PLANS.bundle.price, lang) })}{mxn(PLANS.bundle.price)}</span>
                  <span className="mt-0.5 text-xs font-normal opacity-80">{t('unlock.bundleHint')}</span>
                </span>
              </Button>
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
        {!isPaid && mxnApprox(PLANS.single.price, lang) && <p className="mt-1 text-xs text-muted" data-testid="mxn-note">{t('price.mxnNote')}</p>}
        {msg && <p role="alert" className="mt-3 rounded-lg bg-white px-3 py-2 text-sm">{msg}</p>}
        <GiftForm gift={gift} setGift={setGift} t={t} />
      </section>

      {pattern && !busy && (kitsVisible() && KITS[settings.type]
        ? <KitOffer kit={settings.type} source={source} t={t} lang={lang} />
        : <KitInterest type={settings.type} t={t} lang={lang} />)}

      {pattern && materials && !busy && (
        <Materials
          pattern={pattern} type={settings.type} materials={materials} settings={settings} t={t} lang={lang}
          onEdit={setEditing} editsCount={edits.length} onUndo={() => setEdits([])}
        />
      )}

      <NavBar>
        <Button variant="ghost" onClick={onBack}>← {t('common.back')}</Button>
        <Button variant="link" onClick={onReset}>{t('common.startOver')}</Button>
      </NavBar>

      {editing !== null && pattern && pattern.palette[editing] && (
        <EditSheet
          pattern={pattern} type={settings.type} index={editing} t={t} lang={lang}
          onClose={() => setEditing(null)}
          onReplace={(code) => { setEdits((e) => [...e, { op: 'replace', from: editKeyOf(editing), to: code }]); setEditing(null); }}
          onMerge={(into) => { setEdits((e) => [...e, { op: 'merge', from: editKeyOf(editing), into }]); setEditing(null); }}
        />
      )}
      {askPlan && (
        <BuyModal
          plan={askPlan}
          price={<>{fmtUsd(PLANS[askPlan].price, lang)}<span className="text-base font-normal text-muted">{mxn(PLANS[askPlan].price)}</span></>}
          onContinue={() => goPay(askPlan)}
          onCancel={() => setAskPlan(null)}
          isPbn={settings.type === 'pbn'}
          t={t}
        />
      )}
      {demoPlan && <DemoModal plan={demoPlan} onConfirm={confirmDemo} onCancel={() => setDemoPlan(null)} t={t} />}
    </div>
  );
}
