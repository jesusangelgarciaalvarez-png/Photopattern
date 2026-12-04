export function Button({ variant = 'primary', className = '', ...props }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-[15px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 min-h-12';
  const styles = {
    primary: 'bg-brand text-white shadow-sm hover:bg-brand-dark',
    dark: 'bg-ink text-white hover:bg-black',
    ghost: 'border border-line bg-white text-ink hover:border-ink/40',
    link: 'px-2 text-muted underline-offset-4 hover:text-ink hover:underline min-h-0',
  };
  return <button type="button" className={`${base} ${styles[variant]} ${className}`} {...props} />;
}

/** Card-style radio group. options: [{value, title, desc, extra}] */
export function ChoiceCards({ name, value, onChange, options, cols = 'sm:grid-cols-3' }) {
  return (
    <div role="radiogroup" aria-label={name} className={`grid grid-cols-1 gap-2.5 ${cols}`}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`relative flex items-start gap-3 rounded-2xl border-2 p-3.5 text-left transition ${on ? 'border-brand bg-brand-soft/50' : 'border-line bg-white hover:border-ink/30'}`}
          >
            {o.icon && <span className="mt-0.5 text-2xl leading-none" aria-hidden="true">{o.icon}</span>}
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{o.title}</span>
              {o.desc && <span className="mt-0.5 block text-sm text-muted">{o.desc}</span>}
            </span>
            <span className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? 'border-brand bg-brand' : 'border-line'}`} aria-hidden="true">
              {on && <span className="h-2 w-2 rounded-full bg-white" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Compact segmented control. options: [{value,label}] */
export function Segmented({ label, value, onChange, options }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid max-w-full auto-cols-fr grid-flow-col rounded-full border border-line bg-paper p-1 sm:inline-grid">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`min-h-10 rounded-full px-3 text-sm leading-tight font-semibold transition sm:px-4 ${o.value === value ? 'bg-white text-ink shadow-sm ring-1 ring-line' : 'text-muted hover:text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Slider({ label, value, min, max, step = 0.01, onChange, display }) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-sm font-medium">
        <span>{label}</span>
        {display != null && <span className="tabular-nums text-muted">{display}</span>}
      </span>
      <input type="range" className="mt-1 w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} />
    </label>
  );
}

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.2" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function SectionTitle({ children, hint }) {
  return (
    <div className="mb-2.5">
      <h3 className="text-base font-semibold">{children}</h3>
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  );
}

/**
 * Back / Next bar of a step. `sticky`: on phones it stays pinned to the bottom
 * of the screen, so "Next" is always reachable even when a big crop area or
 * preview fills the screen (touch drags there move the photo, not the page).
 */
export function NavBar({ children, sticky = false }) {
  const base = 'mt-6 flex gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between';
  const mobile = sticky
    ? 'sticky bottom-0 z-30 flex-row items-center justify-between bg-white pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-6px_16px_-10px_rgba(0,0,0,0.25)] sm:static sm:bg-transparent sm:pb-0 sm:shadow-none'
    : 'flex-col-reverse';
  return <div className={`${base} ${mobile}`} data-testid={sticky ? 'navbar-sticky' : undefined}>{children}</div>;
}
