const NUMERALS = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/** One clock-dial ring: hairline circles, sixty ticks and roman numerals. */
export function Dial({ size, className }: { size: number; className?: string }) {
  const c = size / 2;
  const r = c - 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={className}>
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <circle cx={c} cy={c} r={r} />
        <circle cx={c} cy={c} r={r * 0.86} strokeDasharray="2 6" />
        <circle cx={c} cy={c} r={r * 0.62} />
        <circle cx={c} cy={c} r={r * 0.6} strokeOpacity="0.5" />
        <circle cx={c} cy={c} r={r * 0.3} strokeOpacity="0.6" />
        {Array.from({ length: 60 }, (_, i) => (
          <line key={i} x1={c} y1={c - r} x2={c} y2={c - r + (i % 5 ? 6 : 14)} transform={`rotate(${i * 6} ${c} ${c})`} strokeOpacity={i % 5 ? 0.5 : 1} />
        ))}
        {/* a diamond and a cross through the centre, like the opening's sigils */}
        <path d={`M${c} ${c - r * 0.6} L${c + r * 0.6} ${c} L${c} ${c + r * 0.6} L${c - r * 0.6} ${c} Z`} strokeOpacity="0.55" />
        <path d={`M${c - r * 0.3} ${c - r * 0.3} L${c + r * 0.3} ${c + r * 0.3} M${c + r * 0.3} ${c - r * 0.3} L${c - r * 0.3} ${c + r * 0.3}`} strokeOpacity="0.45" />
      </g>
      <g fill="currentColor" fontFamily="'Cabin Sketch', serif" fontSize={size * 0.045} textAnchor="middle" dominantBaseline="middle">
        {NUMERALS.map((n, i) => {
          const a = (i * 30 - 90) * (Math.PI / 180);
          return <text key={n} x={c + Math.cos(a) * r * 0.74} y={c + Math.sin(a) * r * 0.74}>{n}</text>;
        })}
      </g>
    </svg>
  );
}

/** The world's backdrop: two slowly turning dials behind every page. Decorative only. */
export function SageRings() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden text-muted-foreground">
      <div className="absolute -top-48 -right-48 opacity-[0.11] sm:-top-64 sm:-right-40">
        <Dial size={640} className="sage-rings" />
      </div>
      <div className="absolute -bottom-40 -left-40 opacity-[0.07]">
        <Dial size={420} className="sage-rings-reverse" />
      </div>
    </div>
  );
}
