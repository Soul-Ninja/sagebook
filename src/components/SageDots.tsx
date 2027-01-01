import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

// The Sage's small display: 7 × 7 lights. Colour = currentColor.
const ICONS = {
  spark: ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'],
  pencil: ['.....#.', '....###', '...###.', '..###..', '.###...', '.##....', '#......'],
  up: ['...#...', '..###..', '.#.#.#.', '#..#..#', '...#...', '...#...', '...#...'],
  plus: ['.......', '...#...', '...#...', '.#####.', '...#...', '...#...', '.......'],
  think: ['.......', '..###..', '.#...#.', '.#...#.', '.#...#.', '..###..', '.......'],
  link: ['......#', '.....#.', '....#..', '...#...', '..#....', '.#.....', '#......'],
  write: ['.......', '######.', '.......', '#####..', '.......', '######.', '.......'],
};
export type Working = 'think' | 'link' | 'write';

/** When each light comes on, 0..1 of a round: rings spreading out, a sweep across, or lines being written. Null = stays dark. */
const TURN: Record<Working, (row: number, col: number) => number | null> = {
  think: (r, c) => Math.round(Math.hypot(r - 3, c - 3)) / 5,
  link: (r, c) => (r + c) / 13,
  write: (r, c) => (ICONS.write[r]![c] === '#' ? (((r - 1) / 2) * 6 + c) / 18 : null),
};

/** A picture on the display. The unlit lights show only while it is `working`; the Sage's own spark glimmers now and then. */
export function SageDots({ icon, className }: { icon: keyof typeof ICONS; className?: string }) {
  const working = icon === 'think' || icon === 'link' || icon === 'write' ? icon : null;
  return (
    <svg viewBox="0 0 35 35" aria-hidden fill="currentColor" className={cn('shrink-0', className)}>
      {ICONS[icon].flatMap((line, r) =>
        [...line].map((c, col) => {
          const turn = working && TURN[working](r, col);
          if (c !== '#' && !working) return null;
          return <rect key={`${r}${col}`} x={col * 5 + 0.4} y={r * 5 + 0.4} width="4.2" height="4.2" rx="0.9" className={turn !== null ? 'dot' : icon === 'spark' ? 'glimmer' : undefined} opacity={c === '#' ? 1 : 0.18} style={{ '--turn': turn ?? Math.hypot(r - 3, col - 3) / 5 } as CSSProperties} />;
        }),
      )}
    </svg>
  );
}

/** What the Sage is doing right now: its display at work, and a light running through the words. */
export function SageWorking({ doing, children }: { doing: Working; children: string }) {
  return (
    <p className="flex items-center gap-3 text-lg font-bold text-sun">
      <SageDots icon={doing} className="size-8" />
      <span className="sr-only">{children}</span>
      <span aria-hidden>{[...children].map((c, i) => <span key={i} className="lit" style={{ '--i': i } as CSSProperties}>{c}</span>)}</span>
    </p>
  );
}
