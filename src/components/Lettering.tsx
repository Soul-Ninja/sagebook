import { Fragment, useId, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';

// A small fixed set of tilts, so the same words always sit the same way.
const WORD_TILT = [-2, 1.5, -1, 2, -1.5];
const LETTER_TILT = [-4, 3, -2, 5, -3, 2, -5, 3];
const LETTER_DROP = [0, 4, -3, 2, -4, 3, 1, -2]; // hundredths of an em

/**
 * For user-written titles: spread on a `.fit` heading inside a size container (`@container`), it caps the type
 * so the longest word always fits on one line instead of breaking.
 */
export const fitWords = (text: string) => ({ '--longest': Math.max(4, ...text.split(/[\s-]+/).map((w) => w.length)) }) as CSSProperties;

/**
 * Die-cut street lettering: ink outline, hard shadow, words tilting against each other. Colours come from
 * the ground it sits on (index.css, .lettering). `cut` letters it by hand, one tilted letter at a time with
 * a bone edge, for the few biggest headings; plain mode keeps any text, however long, easy to wrap and read.
 */
export function Lettering({ text, cut = false, className }: { text: string; cut?: boolean; className?: string }) {
  const words = text.split(/\s+/).filter(Boolean);
  if (!cut) {
    return (
      <span className={cn('lettering', className)}>
        {words.map((w, i) => (
          <Fragment key={i}>
            {i > 0 && ' '}
            <span className="lettering-word" style={{ '--tilt': `${WORD_TILT[i % WORD_TILT.length]}deg` } as CSSProperties}>{w}</span>
          </Fragment>
        ))}
      </span>
    );
  }
  let n = 0;
  return (
    <span className={cn('lettering', className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="select-none">
        {words.map((w, wi) => (
          <Fragment key={wi}>
            {wi > 0 && ' '}
            <span className="mr-[0.14em] inline-block whitespace-nowrap last:mr-0">
              {[...w].map((c, ci) => {
                const i = n++;
                return (
                  <span
                    key={ci}
                    data-c={c}
                    className="lettering-cut"
                    style={{ '--i': i, '--tilt': `${LETTER_TILT[i % LETTER_TILT.length]}deg`, '--drop-y': `${LETTER_DROP[i % LETTER_DROP.length]! / 100}em` } as CSSProperties}
                  >
                    {c}
                  </span>
                );
              })}
            </span>
          </Fragment>
        ))}
      </span>
    </span>
  );
}

const DRIPS: [x: number, width: number, length: number][] = [
  [26, 14, 30], [58, 20, 58], [96, 12, 22], [182, 18, 44], [214, 12, 18], [318, 22, 66], [358, 14, 34],
  [452, 16, 26], [486, 20, 50], [588, 14, 40], [620, 24, 66], [668, 12, 24],
  [734, 20, 46], [776, 12, 20], [848, 24, 62], [892, 14, 28], [1004, 14, 36], [1030, 18, 60], [1118, 12, 26],
  [1190, 22, 52], [1226, 12, 32], [1320, 16, 40], [1352, 20, 70], [1404, 12, 22],
];
const DRIP_PATH = `M0 0V8${DRIPS.map(([x, w, len]) => `H${x - 6}Q${x} 8 ${x} 14V${len}a${w / 2} ${w / 2} 0 0 0 ${w} 0V14Q${x + w} 8 ${x + w + 6} 8`).join('')}H1440V0z`;

/** Paint running from the bottom of a colour field into the next one. The parent must be `relative`; takes its colour from `className`. */
export function Drips({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden className={cn('drips pointer-events-none absolute inset-x-0 top-full z-10 -mt-px h-21 w-full', className)}>
      <pattern id={id} width="1440" height="84" patternUnits="userSpaceOnUse"><path d={DRIP_PATH} fill="currentColor" /></pattern>
      <rect width="100%" height="82" fill={`url(#${id})`} />
    </svg>
  );
}
