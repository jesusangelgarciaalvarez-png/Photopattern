import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n/index.jsx';
import { Button, ChoiceCards, Segmented, NavBar, Spinner, SectionTitle, Slider } from '../ui.jsx';
import { renderColorImage, renderPbnOutline } from '../../lib/render.js';
import { renderRealistic } from '../../lib/realistic.js';
import { estimatePages, baseSize, CUSTOM_MIN, CUSTOM_MAX } from '../../lib/layout.js';
import { finishedSize, FABRICS, patternDifficulty } from '../../lib/materials.js';
import { LevelDots } from '../DesignCatalog.jsx';
import MessageEditor from '../MessageEditor.jsx';

/** Static preview: chart colors or the realistic "how it will look" render. */
export function PatternThumb({ pattern, type, mode = 'real', drill, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !pattern) return;
    let img;
    if (mode === 'real') {
      const cell = type === 'pbn' ? Math.max(1, 700 / pattern.width) : Math.max(4, Math.min(14, Math.round(900 / pattern.width)));
      img = renderRealistic(pattern, type, cell, { drill });
    } else if (type === 'pbn') {
      const scale = Math.max(1, Math.round(640 / pattern.width));
      img = renderPbnOutline(pattern, { x: 0, y: 0, w: pattern.width, h: pattern.height }, scale, { fill: true, fillAlpha: 0.85, line: [90, 90, 90] });
    } else {
      img = renderColorImage(pattern, Math.max(1, Math.round(600 / pattern.width)));
    }
    c.width = img.width; c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
  }, [pattern, type, mode, drill]);
  return <canvas ref={ref} className={`block h-auto w-full ${className}`} />;
}

const fmt = (n, lang) => n.toLocaleString(lang, { maximumFractionDigits: 1 });

export default function StepSettings({ settings, update, pat, onBack, onNext, suggested }) {
  const { t, lang } = useI18n();
  const { type, size, colors } = settings;
  const p = pat.pattern;
  // Right after switching type the previous pattern is still shown while the
  // new one is computed: a cross/diamond grid has no paint-by-numbers regions.
  const shownType = !p ? type : p.regions ? 'pbn' : type === 'pbn' ? 'cross' : type;
  const shownSettings = shownType === type ? settings : { ...settings, type: shownType };
  const typeIcons = { cross: '🧵', pbn: '🎨', diamond: '💎' };
  const [mode, setMode] = useState('real');

  // Custom size slider: update the label live, regenerate when the user pauses.
  const [custom, setCustom] = useState(settings.customSize || 120);
  useEffect(() => { setCustom(settings.customSize || 120); }, [settings.customSize]);
  const timer = useRef(null);
  const onCustom = (v) => {
    setCustom(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => update({ customSize: v }), 350);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const fs = p && shownType !== 'pbn' ? finishedSize(p, shownType, shownSettings) : null;
  const level = useMemo(() => patternDifficulty(p, shownType), [p, shownType]);

  return (
    <div>
      {suggested && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-sage-soft/70 px-3 py-2 text-sm text-ink" data-testid="suggested-note">
          <LevelDots level={suggested} />{t('catalog.suggested', { level: t(`catalog.levels.${suggested}`) })}
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => update({ type: type === 'pbn' ? 'cross' : type, size: 'custom', customSize: 200, colors: 70, ease: 'photo' })}
            data-testid="pro-preset"
            className={`flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${settings.ease === 'photo' && settings.colors >= 50 ? 'border-brand bg-brand-soft/50' : 'border-dashed border-brand/50 bg-white hover:bg-brand-soft/30'}`}
          >
            <span className="text-2xl" aria-hidden="true">⭐</span>
            <span>
              <span className="block font-semibold">{t('settings.proTitle')}</span>
              <span className="block text-sm text-muted">{t('settings.proDesc')}</span>
            </span>
          </button>
          <section>
            <SectionTitle>{t('settings.typeTitle')}</SectionTitle>
            <ChoiceCards
              name={t('settings.typeTitle')}
              value={type}
              onChange={(v) => update({ type: v })}
              cols="sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-1"
              options={['cross', 'pbn', 'diamond'].map((v) => ({
                value: v, icon: typeIcons[v], title: t(`settings.types.${v}.name`), desc: t(`settings.types.${v}.desc`),
              }))}
            />
          </section>

          <section>
            <SectionTitle>{t('settings.sizeTitle')}</SectionTitle>
            <ChoiceCards
              name={t('settings.sizeTitle')}
              value={size}
              onChange={(v) => update({ size: v })}
              cols="grid-cols-2 sm:grid-cols-4"
              options={['small', 'medium', 'large', 'custom'].map((v) => ({
                value: v,
                title: t(`settings.sizes.${v}.name`),
                desc: type === 'pbn' && v !== 'custom'
                  ? t(`settings.pbnSizes.${v}`)
                  : `${t(`settings.sizes.${v}.grid`)} · ${t(`settings.sizes.${v}.pages`)}`,
              }))}
            />
            {size === 'custom' && (
              <div className="mt-3 rounded-2xl border border-line p-4">
                <Slider
                  label={t('settings.customLabel', { n: custom })}
                  value={custom}
                  min={CUSTOM_MIN}
                  max={CUSTOM_MAX}
                  step={10}
                  onChange={onCustom}
                />
              </div>
            )}
          </section>

          <section>
            <SectionTitle hint={t('settings.colorsHint')}>{t('settings.colorsTitle')}</SectionTitle>
            <Segmented
              label={t('settings.colorsTitle')}
              value={colors}
              onChange={(v) => update({ colors: v })}
              options={(type === 'pbn' ? [15, 25, 35] : [15, 25, 35, 50, 70, 90]).map((n) => ({ value: n, label: type === 'pbn' ? t('settings.colorsN', { n }) : String(n) }))}
            />
          </section>

          <section>
            <SectionTitle hint={t('settings.easeHint')}>{t('settings.easeTitle')}</SectionTitle>
            <Segmented
              label={t('settings.easeTitle')}
              value={settings.ease}
              onChange={(v) => update({ ease: v })}
              options={(type === 'pbn' ? ['detail', 'balanced', 'easy'] : ['photo', 'detail', 'balanced', 'easy']).map((v) => ({ value: v, label: t(`settings.ease.${v}`) }))}
            />
          </section>

          <MessageEditor settings={settings} update={update} t={t} pattern={pat.pattern} />

          <div className="flex flex-wrap gap-x-8 gap-y-5">
            {type === 'cross' && (
              <section>
                <SectionTitle>{t('settings.fabricTitle')}</SectionTitle>
                <Segmented
                  label={t('settings.fabricTitle')}
                  value={settings.fabric}
                  onChange={(v) => update({ fabric: v })}
                  options={FABRICS.map((n) => ({ value: n, label: t('settings.fabricN', { n }) }))}
                />
              </section>
            )}
            {type === 'diamond' && (
              <section>
                <SectionTitle>{t('settings.drillTitle')}</SectionTitle>
                <Segmented
                  label={t('settings.drillTitle')}
                  value={settings.drill}
                  onChange={(v) => update({ drill: v })}
                  options={[{ value: 'square', label: t('settings.drillSquare') }, { value: 'round', label: t('settings.drillRound') }]}
                />
              </section>
            )}
            <section>
              <SectionTitle>{t('settings.paperTitle')}</SectionTitle>
              <Segmented
                label={t('settings.paperTitle')}
                value={settings.paper}
                onChange={(v) => update({ paper: v })}
                options={[{ value: 'letter', label: t('settings.letter') }, { value: 'a4', label: t('settings.a4') }]}
              />
            </section>
            {type !== 'pbn' && (
              <section>
                <SectionTitle>{t('settings.styleTitle')}</SectionTitle>
                <Segmented
                  label={t('settings.styleTitle')}
                  value={settings.style}
                  onChange={(v) => update({ style: v })}
                  options={[{ value: 'color', label: t('settings.styleColor') }, { value: 'bw', label: t('settings.styleBw') }]}
                />
              </section>
            )}
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-4">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 accent-brand"
              checked={!!settings.vivid}
              onChange={(e) => update({ vivid: e.target.checked })}
              data-testid="vivid"
            />
            <span>
              <span className="block font-semibold">🌈 {t('settings.vivid')}</span>
              <span className="block text-sm text-muted">{t('settings.vividHint')}</span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-4">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 accent-brand"
              checked={!!settings.largePrint}
              onChange={(e) => update({ largePrint: e.target.checked })}
              data-testid="large-print"
            />
            <span>
              <span className="block font-semibold">🔍 {t('settings.largePrint')}</span>
              <span className="block text-sm text-muted">{t('settings.largePrintHint')}</span>
            </span>
          </label>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">{t('settings.livePreview')}</p>
            <Segmented
              label={t('settings.livePreview')}
              value={mode}
              onChange={setMode}
              options={[{ value: 'real', label: t('preview.viewReal') }, { value: 'chart', label: t('preview.viewChart') }]}
            />
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-line bg-paper">
            {p ? <PatternThumb pattern={p} type={shownType} mode={mode} drill={settings.drill} className={mode === 'chart' ? 'pixelated' : ''} /> : <div className="aspect-square" />}
            {pat.busy && (
              <div className="absolute inset-0 grid place-items-center bg-white/60">
                <Spinner className="h-8 w-8 text-brand" />
              </div>
            )}
          </div>
          {p && (
            <div className="mt-2 space-y-1 text-sm text-muted">
              {level && (
                <p className="inline-flex items-center gap-2 rounded-full bg-paper px-3 py-1 text-sm font-semibold text-ink" data-testid="pattern-level">
                  <LevelDots level={level} />{t('settings.patternLevel', { level: t(`catalog.levels.${level}`) })}
                </p>
              )}
              <p data-testid="summary">
                {shownType === 'pbn'
                  ? t('settings.summaryPbn', { colors: p.palette.length, regions: p.regions.length, pages: estimatePages(p, shownSettings) })
                  : t('settings.summary', { w: p.width, h: p.height, colors: p.palette.length, pages: estimatePages(p, shownSettings) })}
              </p>
              {fs && (
                <p className="font-medium text-ink" data-testid="finished-size">
                  {t('settings.finished', { w: fmt(fs.cm[0], lang), h: fmt(fs.cm[1], lang), wi: fmt(fs.in[0], lang), hi: fmt(fs.in[1], lang) })}
                </p>
              )}
              <p className="text-xs">✨ {t('settings.subjectNote')}</p>
            </div>
          )}
          <span className="hidden">{baseSize(settings)}</span>
        </aside>
      </div>

      <NavBar sticky>
        <Button variant="ghost" className="shrink-0 whitespace-nowrap" onClick={onBack}>← {t('common.back')}</Button>
        <Button onClick={onNext} disabled={!p} data-testid="next" aria-busy={!p || undefined}>
          {p ? <>{t('common.next')} →</> : <><Spinner />{t('settings.preparing')}</>}
        </Button>
      </NavBar>
    </div>
  );
}
