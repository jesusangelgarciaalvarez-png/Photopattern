export default function Logo({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight ${className}`}>
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#C4543C" />
        <g fill="#FBF7F1">
          {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => (
            <rect key={`${r}${c}`} x={6 + c * 7.5} y={6 + r * 7.5} width="5" height="5" rx="1" opacity={(r + c) % 2 ? 0.55 : 1} />
          )))}
        </g>
      </svg>
      <span className="text-lg">Photo<span className="text-brand">Pattern</span></span>
    </span>
  );
}
