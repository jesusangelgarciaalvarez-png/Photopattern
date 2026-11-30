import { useEffect, useRef, useState } from 'react';
import { Segmented, SectionTitle } from './ui.jsx';
import { DMC } from '../lib/quantize.js';
import { MESSAGE_MAX, TEXT_COLORS, TEXT_POSITIONS, TEXT_STYLES, defaultMessage } from '../lib/text.js';

const rgb = (code) => {
  const d = DMC.find((x) => x.code === code);
  return d ? `rgb(${d.rgb.join(',')})` : '#000';
};

/** Personal message stitched/painted into the pattern. */
export default function MessageEditor({ settings, update, t, compact = false, pattern = null }) {
  const m = { ...defaultMessage, ...(settings.message || {}) };
  const [text, setText] = useState(m.text);
  const timer = useRef(0);
  // Keep in sync when restored from autosave or cleared elsewhere.
  useEffect(() => { setText(m.text); }, [m.text]);
  const set = (patch) => update({ message: { ...m, ...patch } });
  const onText = (v) => {
    const clean = v.slice(0, MESSAGE_MAX);
    setText(clean);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => set({ text: clean }), 350);
  };
  const ideas = [t('message.idea1'), t('message.idea2'), t('message.idea3')];

  return (
    <section data-testid="message-editor">
      {!compact && <SectionTitle hint={t('message.hint')}>✏️ {t('message.title')}</SectionTitle>}
      <textarea
        rows={2}
        value={text}
        maxLength={MESSAGE_MAX}
        onChange={(e) => onText(e.target.value)}
        placeholder={t('message.placeholder')}
        aria-label={t('message.title')}
        className="w-full resize-none rounded-2xl border border-line bg-white px-4 py-3 text-base focus:border-brand focus:outline-none"
        data-testid="message-text"
      />
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <div className="flex flex-wrap gap-1.5">
          {!text && ideas.map((idea) => (
            <button key={idea} type="button" onClick={() => { setText(idea); set({ text: idea }); }}
              className="rounded-full border border-line bg-paper px-3 py-1 font-medium text-ink hover:border-brand">
              {idea}
            </button>
          ))}
          {text && (
            <button type="button" onClick={() => { setText(''); set({ text: '' }); }} className="underline">
              {t('message.clear')}
            </button>
          )}
        </div>
        <span>{text.length}/{MESSAGE_MAX}</span>
      </div>

      {text && pattern?.messageFit && !pattern.messageFit.ok && (
        <p role="alert" className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm" data-testid="message-too-long">
          ⚠️ {t('message.tooLong', { n: pattern.messageFit.maxChars })}
        </p>
      )}
      {text && (
        <div className="mt-3 grid gap-3">
          <Segmented
            label={t('message.posTitle')}
            value={m.pos}
            onChange={(v) => set({ pos: v })}
            options={TEXT_POSITIONS.map((v) => ({ value: v, label: t(`message.pos.${v}`) }))}
          />
          <Segmented
            label={t('message.styleTitle')}
            value={m.style}
            onChange={(v) => set({ style: v })}
            options={TEXT_STYLES.map((v) => ({ value: v, label: t(`message.style.${v}`) }))}
          />
          <div role="radiogroup" aria-label={t('message.colorTitle')} className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-sm font-semibold">{t('message.colorTitle')}</span>
            {TEXT_COLORS.map((code) => (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={m.color === code}
                aria-label={`DMC ${code}`}
                title={`DMC ${code}`}
                onClick={() => set({ color: code })}
                className={`h-9 w-9 rounded-full border-2 ${m.color === code ? 'border-brand ring-2 ring-brand/30' : 'border-line'}`}
                style={{ background: rgb(code) }}
                data-testid={`message-color-${code}`}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
