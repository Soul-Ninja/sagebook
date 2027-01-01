// Cooking times written inside step text ("cook 8–10 minutes"), for recipes that state no total.
const N = String.raw`(?:\d+(?:\.\d+)?\s*[½¼¾]?|[½¼¾]|half(?: an?)?|an?|one|two|three)`;
const TIME = new RegExp(String.raw`(every\s+|each\s+)?(?:(${N})\s*(?:-|–|—|to|or)\s*)?(${N})\s*(hours?|hrs?|h|minutes?|mins?|seconds?|secs?)\b`, 'gi');
const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3 };
const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 };

function amount(s: string): number {
  const t = s.toLowerCase().trim();
  if (t.startsWith('half')) return 0.5;
  if (t in WORDS) return WORDS[t]!;
  return (parseFloat(t) || 0) + (FRACTIONS[t.slice(-1)] ?? 0);
}

/** Minutes named in a text, added up. A range counts its longer end; "stir every 5 minutes" is not a cooking time. */
export function minutesIn(text: string): number {
  let total = 0;
  for (const [, every, , n, unit] of text.matchAll(TIME)) {
    if (every) continue;
    const u = unit![0]!.toLowerCase();
    total += amount(n!) * (u === 'h' ? 60 : u === 's' ? 1 / 60 : 1);
  }
  return total;
}

/**
 * Seconds for a step's timer: only when it names one time, since a sum ("fry 2 min, simmer 10 min") would ring wrong.
 * A range counts its shorter end, so the cook looks early; under a minute isn't worth a timer.
 */
export function timerIn(text: string): number | undefined {
  const times = [...text.matchAll(TIME)].filter((m) => !m[1]);
  const [a, b] = times;
  if (!a || times.length > 2) return undefined;
  if (b && !(/^h/i.test(a[4]!) && /^m/i.test(b[4]!) && /^\s*(?:and\s*)?$/.test(text.slice(a.index + a[0].length, b.index)))) return undefined;
  const seconds = Math.round(times.reduce((sum, m) => sum + amount(m[2] ?? m[3]!) * (/^h/i.test(m[4]!) ? 3600 : /^m/i.test(m[4]!) ? 60 : 1), 0));
  return seconds >= 60 ? seconds : undefined;
}

/** A whole-recipe estimate from its steps, to the nearest 5 minutes once past 10. 0 = unknown: fewer than half the steps name a time, so their sum would be far too short. */
export function estimateMinutes(steps: string[]): number {
  const times = steps.map(minutesIn).filter(Boolean);
  if (times.length < steps.length / 2) return 0;
  const total = Math.round(times.reduce((sum, m) => sum + m, 0));
  return total > 10 ? Math.round(total / 5) * 5 : total;
}
