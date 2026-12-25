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

/** A whole-recipe estimate from its steps, to the nearest 5 minutes once past 10. 0 = the steps name no times. */
export function estimateMinutes(steps: string[]): number {
  const total = Math.round(steps.reduce((sum, s) => sum + minutesIn(s), 0));
  return total > 10 ? Math.round(total / 5) * 5 : total;
}
