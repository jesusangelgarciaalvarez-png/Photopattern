import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n/index.jsx';
import { DESIGNS, seasonalThemes, designThumb, LEVELS, useDesigns, designTitle, themeLabel } from '../lib/designs.js';
import { useStats, useLikes, isNew, score, catalogList } from '../lib/catalogStats.js';
import { Spinner } from './ui.jsx';

export const PICK_EVENT = 'pp-pick-design';
export const TAB_EVENT = 'pp-catalog-tab';

/** Ask the tool to load a design (used by the landing section and step 1). */
export function pickDesign(design) {
  window.dispatchEvent(new CustomEvent(PICK_EVENT, { detail: design }));
}

// Visible "photopattern.org" mark on gallery thumbnails (the full image is only
// used internally to build the pattern; the gallery shows a small, marked copy).
const WM = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="220" height="140"><text x="110" y="76" text-anchor="middle" transform="rotate(-28 110 70)" font-family="Inter,Arial,sans-serif" font-size="19" font-weight="700" fill="white" fill-opacity="0.42" stroke="black" stroke-opacity="0.12" stroke-width="0.6">photopattern.org</text></svg>')}")`;
function Watermark() {
  return <span aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundImage: WM, backgroundSize: '220px 140px' }} data-testid="watermark" />;
}

export const newCount = (list = DESIGNS) => list.filter((d) => isNew(d)).length;

const LEVEL_COLOR = { easy: '#2F9E44', medium: '#F59F00', hard: '#E03131' };
/** Difficulty shown as 1–3 filled dots. */
export function LevelDots({ level, light = false }) {
  const n = { easy: 1, medium: 2, hard: 3 }[level] || 1;
  return (
    <span className="inline-flex gap-0.5" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-2 w-2 rounded-full" style={{ background: i < n ? (light ? '#fff' : LEVEL_COLOR[level]) : (light ? 'rgba(255,255,255,.35)' : '#D9D3CA') }} />
      ))}
    </span>
  );
}

export default function DesignCatalog({ onPick, busyId, compact = false }) {
  const { t, lang } = useI18n();
  const stats = useStats();
  const [likes, toggleLike] = useLikes();
  const { designs: ALL, labels } = useDesigns();
  const tabs = useMemo(() => {
    const list = [];
    if (ALL.some((d) => isNew(d))) list.push('new');
    if (stats && Object.keys(stats).length) list.push('popular');
    const seasonal = seasonalThemes();
    // New categories that only exist in the remote catalog go after the seasonal ones.
    const extra = [...new Set(ALL.map((d) => d.theme))].filter((th) => !seasonal.includes(th));
    return [...list, ...seasonal, ...extra];
  }, [stats, ALL]);
  // Start on the theme of the season (what people stitch next).
  const [tab, setTab] = useState(() => seasonalThemes()[0]);
  const [level, setLevel] = useState('all');
  // Render the grid in pages: hundreds of cards (image + watermark each) at
  // once made phones stutter for seconds while scrolling.
  const PAGE = 24;
  const [shown, setShown] = useState(PAGE);
  useEffect(() => { setShown(PAGE); }, [tab, level]);

  useEffect(() => {
    const on = (e) => setTab(e.detail);
    window.addEventListener(TAB_EVENT, on);
    return () => window.removeEventListener(TAB_EVENT, on);
  }, []);

  const items = useMemo(() => {
    const list = tab === 'new' ? ALL.filter((d) => isNew(d)) : catalogList(ALL, tab, stats);
    return level === 'all' ? list : list.filter((d) => d.level === level);
  }, [tab, stats, level, ALL]);

  const topIds = useMemo(() => {
    if (!stats) return new Set();
    return new Set([...ALL].sort((a, b) => score(stats[b.id]) - score(stats[a.id])).slice(0, 5)
      .filter((d) => score(stats[d.id]) > 0).map((d) => d.id));
  }, [stats, ALL]);

  return (
    <div>
      <div role="tablist" aria-label={t('catalog.title')} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-2" style={{ scrollbarWidth: 'thin' }}>
        {tabs.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            data-testid={`theme-${id}`}
            className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition ${tab === id ? 'bg-ink text-white' : 'border border-line bg-white text-muted hover:text-ink'}`}
          >
            {id === 'new' ? `✨ ${t('themes.new')}` : themeLabel(id, t, lang, labels)}
          </button>
        ))}
      </div>
      <div role="group" aria-label={t('catalog.levelHint')} className="mt-1 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-semibold tracking-wide text-muted uppercase">{t('catalog.levelHint')}:</span>
        {['all', ...LEVELS].map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={level === l}
            onClick={() => setLevel(l)}
            data-testid={`level-${l}`}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition ${level === l ? 'bg-brand text-white' : 'bg-paper text-muted hover:text-ink'}`}
          >
            {l !== 'all' && <LevelDots level={l} light={level === l} />}
            {t(`catalog.levels.${l}`)}
          </button>
        ))}
      </div>
      {items.length === 0 ? (
        <p className="rounded-2xl bg-paper p-6 text-center text-sm text-muted">{t('catalog.empty')}</p>
      ) : (
        <ul className={`mt-2 grid gap-3 ${compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'}`}>
          {items.slice(0, shown).map((d) => {
            const liked = likes.has(d.id);
            const title = designTitle(d, t, lang);
            return (
              <li key={d.id} className="group relative overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:shadow-md">
                <button
                  type="button"
                  className="block w-full text-left"
                  onClick={() => onPick(d)}
                  disabled={!!busyId}
                  data-testid={`design-${d.id}`}
                  aria-label={`${t('catalog.use')}: ${title}`}
                >
                  <div className="relative aspect-square overflow-hidden bg-paper">
                     <img src={designThumb(d)} alt="" loading="lazy" draggable={false} onContextMenu={(e) => e.preventDefault()} crossOrigin={d.kind === 'remote' ? 'anonymous' : undefined} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                    <Watermark />
                    <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                      {isNew(d) && <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-white">{t('catalog.newBadge')}</span>}
                      {topIds.has(d.id) && <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-white">🔥 {t('catalog.popularBadge')}</span>}
                    </div>
                    {busyId === d.id && (
                      <div className="absolute inset-0 grid place-items-center bg-white/70"><Spinner className="h-7 w-7 text-brand" /></div>
                    )}
                  </div>
                  <div className="px-3 pt-2 pb-3">
                    <p className="line-clamp-2 min-h-10 text-sm leading-5 font-semibold">{title}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-ink">
                      <LevelDots level={d.level} />{t(`catalog.levels.${d.level}`)}
                    </p>
                    {d.kind === 'remote' || d.kind === 'original' ? (
                      <p className="truncate text-[11px] text-muted">{t('catalog.original')}</p>
                    ) : (
                      <p className="truncate text-[11px] text-muted" title={`${d.credit.artist} – ${d.credit.title} (${d.credit.museum})`}>
                        {d.credit.artist ? d.credit.artist + ' · ' : ''}{t('catalog.publicDomain', { museum: d.credit.museum })}
                      </p>
                    )}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => toggleLike(d.id)}
                  aria-pressed={liked}
                  aria-label={liked ? t('catalog.liked') : t('catalog.like')}
                  title={liked ? t('catalog.liked') : t('catalog.like')}
                  className={`absolute top-2 right-2 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-lg shadow transition ${liked ? 'text-brand' : 'text-muted hover:text-brand'}`}
                >
                  {liked ? '♥' : '♡'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {items.length > shown && (
        <div className="mt-4 text-center">
          <button type="button" onClick={() => setShown((n) => n + PAGE * 2)} className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink hover:border-brand" data-testid="catalog-more">
            {t('catalog.showMore', { n: items.length - shown })}
          </button>
        </div>
      )}
    </div>
  );
}
