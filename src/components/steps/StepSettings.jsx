import { useEffect, useRef } from 'react';
import { useI18n } from '../../i18n/index.jsx';
import { Button, ChoiceCards, Segmented, NavBar, Spinner, SectionTitle } from '../ui.jsx';
import { renderColorImage, renderPbnOutline } from '../../lib/render.js';
import { estimatePages } from '../../lib/layout.js';

export function PatternThumb({ pattern, type, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !pattern) return;
    const ctx = c.getContext('2d');
    if (type === 'pbn') {
      const scale = Math.max(1, Math.round(640 / pattern.width));
      const img = renderPbnOutline(pattern, { x: 0, y: 0, w: pattern.width, h: pattern.height }, scale, { fill: true, fillAlpha: 0.85, line: [90, 90, 90] });
      c.width = img.width; c.height = img.height;
      ctx.drawImage(img, 0, 0);
    } else {
      const px = Math.max(1, Math.round(600 / pattern.width));
      const img = renderColorImage(pattern, px);
      c.width = img.width; c.height = img.height;
      ctx.drawImage(img, 0, 0);
    }
  }, [pattern, type]);
  return <canvas ref={ref} className={`block h-auto w-full ${className}`} />;
}

export default function StepSettings({ settings, update, pat, onBack, onNext }) {
  const { t } = useI18n();
  const { type, size, colors } = settings;
  const p = pat.pattern;
  const typeIcons = { cross: '🧵', pbn: '🎨', diamond: '💎' };

  return (
    <div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-6">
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
              cols="grid-cols-3"
              options={['small', 'medium', 'large'].map((v) => ({
                value: v,
                title: t(`settings.sizes.${v}.name`),
                desc: type === 'pbn' ? t(`settings.pbnSizes.${v}`) : `${t(`settings.sizes.${v}.grid`)} · ${t(`settings.sizes.${v}.pages`)}`,
              }))}
            />
          </section>
          <section>
            <SectionTitle hint={t('settings.colorsHint')}>{t('settings.colorsTitle')}</SectionTitle>
            <Segmented
              label={t('settings.colorsTitle')}
              value={colors}
              onChange={(v) => update({ colors: v })}
              options={[15, 25, 35].map((n) => ({ value: n, label: t('settings.colorsN', { n }) }))}
            />
          </section>
          <div className="flex flex-wrap gap-x-8 gap-y-5">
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
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <p className="mb-2 text-sm font-semibold">{t('settings.livePreview')}</p>
          <div className="relative overflow-hidden rounded-2xl border border-line bg-paper">
            {p ? <PatternThumb pattern={p} type={type} className="pixelated" /> : <div className="aspect-square" />}
            {pat.busy && (
              <div className="absolute inset-0 grid place-items-center bg-white/60">
                <Spinner className="h-8 w-8 text-brand" />
              </div>
            )}
          </div>
          {p && (
            <p className="mt-2 text-sm text-muted" data-testid="summary">
              {type === 'pbn'
                ? t('settings.summaryPbn', { colors: p.palette.length, regions: p.regions.length, pages: estimatePages(p, type, size) })
                : t('settings.summary', { w: p.width, h: p.height, colors: p.palette.length, pages: estimatePages(p, type, size) })}
            </p>
          )}
        </aside>
      </div>

      <NavBar>
        <Button variant="ghost" onClick={onBack}>← {t('common.back')}</Button>
        <Button onClick={onNext} disabled={!p} data-testid="next">{t('common.next')} →</Button>
      </NavBar>
    </div>
  );
}

