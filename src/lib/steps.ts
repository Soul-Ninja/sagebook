// Amounts named inside a step ("Add 2 tbsp oil"), so they follow the servings like the ingredient list does.
import { containsPhrase, lookupCanonical, normalizeName } from '@/engine/canonical';
import { formatAmount, formatQty } from '@/engine/format';
import { parseQuantity, toUnit, UNITS } from '@/engine/units';
import type { Ingredient } from '@/types/recipe';

/** An ingredient at the recipe's own size, and its amount now. */
export interface ScaledAmount {
  ingredient: Pick<Ingredient, 'name' | 'qty' | 'unit'>;
  qty: number | null;
}

/** The ways a step may name an ingredient: as written, by its last word, or by a dictionary name for it. */
export function namesOf(name: string): string[][] {
  const full = normalizeName(name);
  return [full, full.slice(-1), ...(lookupCanonical(name)?.aliases.map(normalizeName) ?? [])].filter((p) => p.length);
}

const NOT_FOOD = /^\s*-?\s*(?:[°%]|(?:min(?:ute)?s?|sec(?:ond)?s?|h(?:ou)?rs?|degrees?|inch(?:es)?|cm|mm|times?|people|servings?)\b)/i;
const isCount = (unit: string | null) => !unit || UNITS[unit]?.kind === 'count'; // "5 garlic cloves" and "5 cloves garlic"

function eachAmount(text: string, rows: ScaledAmount[], put: (written: string, qty: number, unit: string | null, ratio: number) => string): string {
  let out = '';
  for (let at = 0; at < text.length; ) {
    const start = text.slice(at).search(/[\d½⅓⅔¼¾⅛]/);
    if (start < 0) return out + text.slice(at);
    out += text.slice(at, at + start);
    at += start;
    const here = text.slice(at);
    const q = parseQuantity(here);
    const word = q?.rest.match(/^\s*([a-z]+)\b/i);
    const unit = word ? toUnit(word[1]!) : null;
    const written = q ? here.slice(0, here.length - q.rest.length + (unit ? word![0].length : 0)) : here.match(/^[\d.]+|^./)![0];
    const row = q && !NOT_FOOD.test(q.rest) ? rowNamed(here.slice(written.length), unit, q.value, rows) : undefined;
    out += row ? put(written, q!.value, unit, row.qty! / row.ingredient.qty!) : written;
    at += written.length;
  }
  return out;
}

/** The ingredient right after an amount. Undefined when it is unclear which one is meant. */
function rowNamed(after: string, unit: string | null, qty: number, rows: ScaledAmount[]): ScaledAmount | undefined {
  const words = normalizeName(after.split(/[.;:(\d½⅓⅔¼¾⅛]|\b(?:and|with|to|in|into|until)\b/)[0]!).slice(0, 6);
  const found = rows
    .filter((r) => r.qty && r.ingredient.qty && (r.ingredient.unit === unit || (isCount(unit) && isCount(r.ingredient.unit))))
    .map((r) => ({ r, len: Math.max(0, ...namesOf(r.ingredient.name).map((p) => (containsPhrase(words, p) ? p.length : 0))) }))
    .filter((x) => x.len);
  const best = found.filter((x) => x.len === Math.max(...found.map((y) => y.len))).map((x) => x.r);
  return best.length > 1 ? best.find((r) => r.ingredient.qty === qty) : best[0];
}

/** The step with its amounts at the size the ingredients have now. */
export const scaleStep = (text: string, rows: ScaledAmount[]): string =>
  eachAmount(text, rows, (written, qty, unit, ratio) => (Math.abs(ratio - 1) < 1e-9 ? written : unit ? formatAmount(qty * ratio, unit) : formatQty(qty * ratio, null).text));

/** The step without the amounts `scaleStep` takes care of: what is left has to be checked by hand. */
export const withoutScaled = (text: string, rows: ScaledAmount[]): string => eachAmount(text, rows, () => '');

/** "Heat the oil: Add 2 tbsp…" → its short name and the rest; no name → ''. */
export function stepName(text: string): [name: string, rest: string] {
  const m = text.match(/^(\p{L}[^.:;,\d]{1,38}:)\s+(?=\S)/u);
  return m ? [m[1]!, text.slice(m[1]!.length)] : ['', text];
}
