import { useEffect, useMemo, useState } from 'react';
import { Button } from './ui.jsx';
import { kitLinks, shopLink, setLink, storeInfo, hasAffiliate } from '../lib/shop.js';
import { rgbToHex } from '../lib/color.js';

const KEY = 'pp_shop_done_v1';

function readDone(id) {
  try { return new Set((JSON.parse(localStorage.getItem(KEY)) || {})[id] || []); } catch { return new Set(); }
}
function writeDone(id, set) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY)) || {};
    all[id] = [...set];
    const keys = Object.keys(all);
    if (keys.length > 20) delete all[keys[0]];
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* private mode: progress just isn't remembered */ }
}

/** Builds the list: kit items first, then every color with its quantity. */
function buildItems({ type, materials, settings, store, t, lang }) {
  const fmt = (n) => n.toLocaleString(lang);
  const kit = kitLinks(type, store, { fabric: settings.fabric }).map((k) => ({ id: `kit-${k.id}`, label: t(`kit.items.${k.id}`), href: k.href }));
  let colors;
  if (type === 'pbn') {
    colors = materials.paints.map((p) => ({ id: `paint-${p.id}`, label: t(`paints.${p.id}`), rgb: p.rgb, href: shopLink('paint', p.id, store) }));
  } else if (type === 'diamond') {
    colors = materials.rows.map((r) => ({ id: `c-${r.code}`, label: `DMC ${r.code} · ${r.name}`, qty: t('shopAssist.drillsQty', { n: fmt(r.drills), bags: fmt(Math.ceil(r.drills / 200)) }), rgb: r.rgb, href: shopLink('drill', r.code, store) }));
  } else {
    colors = materials.rows.map((r) => ({ id: `c-${r.code}`, label: `DMC ${r.code} · ${r.name}`, qty: t('shopAssist.skeinsQty', { n: fmt(r.skeins) }), rgb: r.rgb, href: shopLink('dmc', r.code, store) }));
  }
  return [...kit, ...colors].filter((x) => x.href);
}

export default function ShoppingAssistant({ type, materials, settings, store, t, lang, onClose }) {
  const items = useMemo(() => buildItems({ type, materials, settings, store, t, lang }), [type, materials, settings, store, t, lang]);
  const listId = useMemo(() => `${type}:${items.map((i) => i.id).join(',')}`.slice(0, 400), [type, items]);
  const [done, setDone] = useState(() => readDone(listId));
  useEffect(() => { setDone(readDone(listId)); }, [listId]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const mark = (id) => setDone((d) => { const n = new Set(d); n.add(id); writeDone(listId, n); return n; });
  const toggle = (id) => setDone((d) => { const n = new Set(d); if (n.has(id)) n.delete(id); else n.add(id); writeDone(listId, n); return n; });
  const next = items.find((i) => !done.has(i.id));
  const open = (item) => { window.open(item.href, '_blank', 'noopener'); mark(item.id); };
  const colorCount = type === 'pbn' ? materials.paints.length : materials.rows.length;
  const set = type !== 'pbn' && colorCount >= 15 ? setLink(type, store, colorCount) : null;
  const host = storeInfo(store).host.replace('www.', '');

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={t('shopAssist.title')} onClick={onClose}>
      <div className="flex max-h-[92dvh] w-full min-w-0 max-w-lg flex-col overflow-hidden rounded-t-3xl bg-card shadow-xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()} data-testid="shop-assistant">
        <div className="border-b border-line p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-lg font-semibold">🛒 {t('shopAssist.title')}</h3>
              <p className="text-sm text-muted">{t('shopAssist.how', { store: host })}</p>
            </div>
            <button type="button" onClick={onClose} aria-label={t('unlock.cancel')} className="text-xl text-muted">✕</button>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper" aria-hidden="true">
            <div className="h-full bg-sage transition-all" style={{ width: `${(100 * done.size) / Math.max(1, items.length)}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted" data-testid="shop-progress">{t('shopAssist.progress', { done: Math.min(done.size, items.length), total: items.length })}</p>
          {next ? (
            <Button className="mt-3 w-full !whitespace-normal" onClick={() => open(next)} data-testid="shop-next">
              {t('shopAssist.next', { item: next.label })} ↗
            </Button>
          ) : (
            <p className="mt-3 rounded-xl bg-sage-soft px-3 py-2 text-sm font-semibold" data-testid="shop-finished">✅ {t('shopAssist.finished', { store: host })}</p>
          )}
        </div>

        <div className="overflow-y-auto p-4 sm:p-5">
          {set && (
            <a href={set.href} target="_blank" rel="sponsored noopener" className="mb-4 block rounded-2xl border border-brand/30 bg-brand-soft/40 p-3 text-sm hover:border-brand" data-testid="shop-set">
              <span className="block font-semibold">💡 {t('shopAssist.setTitle')}</span>
              <span className="text-muted">{t(type === 'diamond' ? 'shopAssist.setDiamond' : 'shopAssist.setCross', { n: set.n, colors: colorCount })}</span>
              <span className="mt-1 block font-semibold text-brand">{t('shopAssist.setCta', { n: set.n })} ↗</span>
            </a>
          )}
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {items.map((it) => {
              const ok = done.has(it.id);
              return (
                <li key={it.id} className="flex items-center gap-3 px-3 py-2.5">
                  <input type="checkbox" className="h-5 w-5 shrink-0 accent-sage" checked={ok} onChange={() => toggle(it.id)} aria-label={t('shopAssist.added', { item: it.label })} />
                  {it.rgb && <span className="inline-block h-6 w-6 shrink-0 rounded border border-black/10" style={{ background: rgbToHex(...it.rgb) }} />}
                  <span className={`min-w-0 flex-1 text-sm ${ok ? 'text-muted line-through' : ''}`}>
                    <span className="block truncate font-medium">{it.label}</span>
                    {it.qty && <span className="block text-xs text-muted">{it.qty}</span>}
                  </span>
                  <button type="button" onClick={() => open(it)} className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs font-semibold hover:border-brand">
                    {ok ? t('shopAssist.again') : t('shopAssist.open')} ↗
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-muted">
            {t('shopAssist.note')}
            {hasAffiliate(store) && ` ${t('kit.affiliate')}`}
          </p>
        </div>
      </div>
    </div>
  );
}
