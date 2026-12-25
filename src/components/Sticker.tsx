import type { ReactElement } from 'react';
import type { StickerName } from '@/lib/stickers';
import { cn } from '@/lib/utils';

const K = '#080808';
const Y = '#ffc800';
const I = '#fffdf3';
const B = '#d9d1ae';

/** A highlight or shade stroke inside a shape: no outline of its own. */
const Shade = ({ d, c = B, w = 5 }: { d: string; c?: string; w?: number }) => <path data-shade="" d={d} fill="none" stroke={c} strokeWidth={w} />;

// Food drawn in the poster's own hand: ink outline, yellow, ivory and bone only. 120 × 120 each.
const ART: Record<StickerName, ReactElement> = {
  pot: (
    <>
      <path d="M44 36q-9-8 0-16t0-15M62 36q-9-8 0-16t0-15M80 36q-9-8 0-16t0-15" fill="none" strokeWidth={6} />
      <path d="M28 64H15q-6 0-6 6t7 6h13M92 64h13q6 0 6 6t-7 6H91" fill="none" strokeWidth={7} />
      <path d="M26 54h68l-4 40q-1 9-10 9H40q-9 0-10-9z" fill={I} />
      <Shade d="M83 64l-3 27" />
      <rect x="19" y="45" width="82" height="13" rx="5" fill={Y} />
    </>
  ),
  pan: (
    <>
      <path d="M84 82l27 25" fill="none" strokeWidth={16} />
      <circle cx="52" cy="56" r="45" fill={K} />
      <circle cx="52" cy="56" r="36" fill={Y} />
      <path d="M28 46q-4-15 11-16 17-1 17 13 1 15-13 15T28 46z" fill={I} strokeWidth={4} />
      <path d="M50 70q-3-14 12-14 16 0 15 13-1 14-13 13-12 0-14-12z" fill={I} strokeWidth={4} />
      <circle cx="42" cy="44" r="6.5" fill={Y} strokeWidth={4} />
      <circle cx="64" cy="69" r="6.5" fill={Y} strokeWidth={4} />
      <path d="M33 74l5 5M72 40l5-5M66 34l3 6" fill="none" strokeWidth={4} />
    </>
  ),
  chilli: (
    <>
      <path d="M43 28Q38 14 22 13" fill="none" strokeWidth={9} />
      <path d="M36 30q22-14 36 6 26 32 28 74-42-6-62-44-12-22-2-36z" fill={Y} />
      <Shade d="M56 38q24 24 32 50" c={I} w={6} />
      <path d="M31 40q-4-18 14-19 13 0 16 11-16-2-30 8z" fill={I} />
    </>
  ),
  garlic: (
    <>
      <path d="M58 9q1 26 27 40 21 13 15 35-7 22-40 22T20 84q-6-22 15-35Q56 34 50 12z" fill={I} />
      <Shade d="M88 64q7 12-2 26" w={6} />
      <path d="M57 40Q40 66 49 104M60 40q18 26 11 64" fill="none" strokeWidth={4} />
    </>
  ),
  lemon: (
    <>
      <circle cx="60" cy="60" r="49" fill={Y} />
      <circle cx="60" cy="60" r="38" fill={I} strokeWidth={4} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M60 54l-9-21q9-7 18 0z" fill={Y} strokeWidth={3.5} transform={`rotate(${a} 60 60)`} />)}
    </>
  ),
  tomato: (
    <>
      <path d="M60 34q42-9 46 31 0 41-46 41T14 65q4-40 46-31z" fill={Y} />
      <Shade d="M28 66q0-15 11-18" c={I} w={7} />
      <path d="M60 40l-20 4 11-12-15-9 18 1 3-16 10 14 17-6-9 14 12 10z" fill={K} strokeWidth={4} />
    </>
  ),
  banana: (
    <>
      <path d="M27 20q3 57 68 60 14 1 12 13-37 22-73-6Q6 60 15 22z" fill={Y} />
      <Shade d="M31 52q16 26 48 32" c={I} w={6} />
      <path d="M21 34q3 48 68 58" fill="none" strokeWidth={3.5} />
      <path d="M14 23l14-3-3-12-10 2zM96 80l11 13" fill={K} />
    </>
  ),
  pancakes: (
    <>
      <ellipse cx="60" cy="101" rx="54" ry="9" fill={I} />
      <rect x="17" y="80" width="86" height="18" rx="9" fill={Y} />
      <rect x="21" y="64" width="80" height="18" rx="9" fill={B} />
      <rect x="18" y="48" width="84" height="18" rx="9" fill={Y} />
      <ellipse cx="60" cy="45" rx="42" ry="13" fill={Y} />
      <path d="M26 45q34-17 68 0 5 17-4 18-6 0-7-9-9 1-9 13-1 13-8 12-6-1-5-19-13 0-15 7-7 7-13-2-4-8-7-20z" fill={K} strokeWidth={2} />
      <Shade d="M38 44q12-5 22-5" w={4} />
      <path d="M50 27l22-4 4 13-22 5z" fill={I} strokeWidth={4} />
    </>
  ),
  jar: (
    <>
      <path d="M38 28h44q13 8 13 20v46q0 13-13 13H38q-13 0-13-13V48q0-12 13-20z" fill={I} />
      <path d="M26 66q17-7 34 0t34 0v28q0 12-12 12H38q-12 0-12-12z" fill={Y} strokeWidth={4} />
      <circle cx="44" cy="54" r="6" fill={K} />
      <circle cx="61" cy="50" r="6" fill={K} />
      <circle cx="77" cy="56" r="6" fill={K} />
      <path d="M40 82l7-3M56 92l7-3M72 80l7 3M46 95l4 2M78 94l4-2" fill="none" strokeWidth={4} />
      <rect x="32" y="12" width="56" height="17" rx="4" fill={Y} />
      <path d="M45 13v15M60 13v15M75 13v15" fill="none" strokeWidth={3.5} />
    </>
  ),
  drumstick: (
    <>
      <path d="M57 78L37 95q4 14-7 15-9 1-9-10-12 1-11-9 2-10 15-6l18-20z" fill={I} />
      <path d="M51 78Q26 61 37 35 50 9 81 16q31 11 25 41-10 31-39 27-9-1-16-6z" fill={Y} />
      <Shade d="M53 42q7-13 21-13" c={I} w={7} />
      <path d="M84 62l7-5M74 71l6-1" fill="none" strokeWidth={4} />
    </>
  ),
  bowl: (
    <>
      <path d="M42 34q-8-7 0-14t0-13M61 34q-8-7 0-14t0-13M80 34q-8-7 0-14t0-13" fill="none" strokeWidth={6} />
      <path d="M10 56h100q-2 38-32 46H42Q12 94 10 56z" fill={I} />
      <ellipse cx="60" cy="56" rx="50" ry="14" fill={Y} />
      <Shade d="M95 72q-6 14-19 20" w={6} />
      <path d="M36 56l8-3M55 61l8 1M74 53l8 3M58 50l5-1" fill="none" strokeWidth={4.5} />
      <path d="M24 78l9 8 9-8 9 8 9-8" fill="none" strokeWidth={4} />
    </>
  ),
  carrot: (
    <>
      <path d="M80 36q-2-20 9-28 6 12 2 24 12-12 24-9-2 14-22 22z" fill={I} />
      <path d="M52 34q20-14 35 1 15 14 2 31-26 22-73 45-10 2-8-8 20-48 44-69z" fill={Y} />
      <path d="M52 46l12 9M42 66l13 11M70 64l10 8M30 84l8 7" fill="none" strokeWidth={4} />
    </>
  ),
  bread: (
    <>
      <path d="M21 44Q6 16 38 13h44q32 3 17 31v55q0 8-8 8H29q-8 0-8-8z" fill={Y} />
      <path d="M33 42q-12-17 9-18h36q21 1 9 18v49q0 5-5 5H38q-5 0-5-5z" fill={I} strokeWidth={4} />
      <Shade d="M76 50v32" />
      <path d="M45 46l5 4M62 60l5-3M48 74l6 1" fill="none" strokeWidth={4} />
    </>
  ),
  mushroom: (
    <>
      <path d="M44 60q-3 24-8 38-1 10 24 10t24-10q-5-14-8-38z" fill={I} />
      <Shade d="M72 72q2 14 5 24" />
      <path d="M8 62Q10 14 60 12q50 2 52 50-2 9-14 9H22Q10 71 8 62z" fill={Y} />
      <circle cx="40" cy="42" r="8" fill={I} strokeWidth={4} />
      <circle cx="68" cy="32" r="6" fill={I} strokeWidth={4} />
      <circle cx="86" cy="54" r="7" fill={I} strokeWidth={4} />
    </>
  ),
  whisk: (
    <g transform="rotate(28 60 60)">
      <path d="M60 70Q24 44 42 17q18-20 36 0 18 27-18 53z" fill={I} />
      <path d="M60 70Q42 42 53 9M60 70q18-28 7-61M60 70V6" fill="none" strokeWidth={4} />
      <rect x="51" y="66" width="18" height="50" rx="7" fill={Y} />
      <path d="M53 78h14" fill="none" strokeWidth={4} />
    </g>
  ),
  egg: (
    <>
      <path d="M20 46Q24 12 58 7q34 1 42 34l-15-7-9 13-15-9-10 14-14-10z" fill={I} transform="rotate(-9 60 30)" />
      <path d="M36 76q-2-22 24-22t26 20z" fill={Y} />
      <path d="M18 68l15-9 11 12 14-11 14 11 11-12 19 7q2 42-42 45Q18 111 18 68z" fill={I} />
      <Shade d="M88 80q-3 14-15 20" w={6} />
    </>
  ),
  core: (
    <>
      <path d="M60 26Q59 12 71 5" fill="none" strokeWidth={6} />
      <path d="M29 24q31 13 62 0 13 14-9 25-15 11 0 27 21 13 8 26-30-12-60 0-13-13 8-26 15-16 0-27-22-11-9-25z" fill={I} />
      <path d="M29 24q31 13 62 0 9 10-2 18-29 10-58 0-11-8-2-18zM30 102q30-12 60 0 8-9-1-17-29-9-58 0-9 8-1 17z" fill={Y} />
      <path d="M56 58q-2 7 2 9M65 56q3 6 0 10" fill="none" strokeWidth={5} />
    </>
  ),
  shaker: (
    <g transform="rotate(14 60 60)">
      <path d="M37 44h46l9 56q1 9-9 9H37q-10 0-9-9z" fill={I} />
      <Shade d="M78 56l6 38" w={6} />
      <path d="M34 44q0-33 26-33t26 33z" fill={Y} />
      <path d="M50 27h1M60 22h1M70 27h1M56 34h1M66 34h1" fill="none" strokeWidth={6} />
      <path d="M70 68q-18-9-19 2t17 11-1 13q-10 3-18-4" fill="none" strokeWidth={6} />
    </g>
  ),
};

/**
 * A die-cut food sticker: the drawing over a fat ivory contour of itself, so it reads on every ground.
 * Decorative: whatever it illustrates is always named in text beside it.
 */
export function Sticker({ name, className, cut = true }: { name: StickerName; className?: string; cut?: boolean }) {
  return (
    <svg viewBox="-8 -8 136 136" aria-hidden className={cn('sticker shrink-0', className)}>
      {cut && <g className="sticker-cut">{ART[name]}</g>}
      <g stroke={K} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">{ART[name]}</g>
    </svg>
  );
}
