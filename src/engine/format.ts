// Display formatting for scaled amounts: readable fractions for spoons/cups, sensible metric rounding,
// and practical minimums so a positive amount never displays as 0.
import { UNITS } from './units';

type Fraction = [value: number, glyph: string];

// Spoons and cups: eighths, quarters, thirds, halves (⅛ tsp is a real measure).
const KITCHEN: Fraction[] = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1, '']];
// Counts, ounces, pounds: quarters only ("1⅓ onions" reads oddly).
const QUARTERS: Fraction[] = [[0, ''], [1 / 4, '¼'], [1 / 2, '½'], [3 / 4, '¾'], [1, '']];

const SPOONS_AND_CUPS = new Set(['tsp', 'tbsp', 'cup']);
const SMALL_METRIC = new Set(['g', 'ml']);
const LARGE_METRIC = new Set(['kg', 'l']);

/** Nearest fraction from `set`, as "1½"; a positive amount never snaps below the smallest step. */
function snap(x: number, set: Fraction[]): { value: number; text: string } {
  let whole = Math.floor(x);
  let [frac, glyph] = set.reduce((best, f) => (Math.abs(f[0] - (x - whole)) < Math.abs(best[0] - (x - whole)) ? f : best));
  if (frac === 1) [whole, frac, glyph] = [whole + 1, 0, ''];
  if (whole === 0 && frac === 0) [frac, glyph] = set[1]!; // practical minimum
  return { value: whole + frac, text: `${whole || ''}${glyph}` || '0' };
}

/** Round to a multiple of `step` without float noise ("0.30000000000000004"). */
function roundTo(x: number, step: number): number {
  return Number((Math.round(x / step) * step).toFixed(4));
}

/** Coarser steps for bigger amounts; never rounds a positive amount to 0. */
function metric(x: number, steps: [below: number, step: number][], last: number): number {
  const step = steps.find(([below]) => x < below)?.[1] ?? last;
  return Math.max(roundTo(x, step), steps[0]![1]);
}

/** The number part of an amount, plus its numeric value (for singular/plural). */
export function formatQty(qty: number, unit: string | null): { value: number; text: string } {
  if (qty === 0) return { value: 0, text: '0' };
  if (unit && SPOONS_AND_CUPS.has(unit)) return snap(qty, KITCHEN);
  if (unit && SMALL_METRIC.has(unit)) {
    const v = metric(qty, [[20, 1], [100, 5], [1000, 10]], 50); // 7 g, 45 g, 340 g, 1250 g
    return { value: v, text: String(v) };
  }
  if (unit && LARGE_METRIC.has(unit)) {
    const v = metric(qty, [[1, 0.05], [10, 0.1]], 1); // 0.25 kg, 1.5 kg, 12 kg
    return { value: v, text: String(v) };
  }
  return snap(qty, QUARTERS); // counts, oz, lb, unknown units, no unit
}

const METRIC = '(?:[°%]|(?:kg|kilos?|kilograms?|g|gms?|grams?|ml|l|lit(?:er|re)s?|cm|mm|degrees?)\\b)';
const DECIMAL = new RegExp(`(?<![\\d.])(\\d*)(\\.\\d+)(?![\\d.]|(?:\\s*(?:-|–|to)\\s*[\\d.]+)?\\s*${METRIC})`, 'gi');

const SLASHED: Record<string, string> = { '1/8': '⅛', '1/4': '¼', '1/3': '⅓', '1/2': '½', '2/3': '⅔', '3/4': '¾' };
const SLASH = new RegExp(`(?<![\\d./])(?:(\\d+)[ -])?(${Object.keys(SLASHED).join('|')})(?![\\d/]|\\.\\d)`, 'g');

/** "0.5 tsp", "1/2 tsp" → "½ tsp" in written text. Metric amounts ("1.5 kg") and odd decimals stay. */
export const kitchenFractions = (text: string): string =>
  text.replace(SLASH, (_all, whole: string | undefined, part: string) => `${whole ?? ''}${SLASHED[part]}`).replace(DECIMAL, (all, whole: string, part: string) => {
    const glyph = KITCHEN.find(([v, g]) => g && Math.abs(v - Number(part)) < 0.007)?.[1];
    return glyph ? `${Number(whole) || ''}${glyph}` : all;
  });

/** "1½ cups", "340 g", "2 cloves", "3 eggs" → "3"; null qty → "to taste". */
export function formatAmount(qty: number | null, unit: string | null): string {
  if (qty === null) return 'to taste';
  const { value, text } = formatQty(qty, unit);
  if (!unit) return text;
  const label = value > 1 ? (UNITS[unit]?.plural ?? unit) : unit;
  return `${text} ${label}`;
}
