// Deterministic ingredient-line parser: "1½ cups flour, sifted" → { qty: 1.5, unit: 'cup', name: 'flour, sifted' }.
// No HTML/NLP: plain string handling, so it also fits the 10 ms importer budget (Phase 1B).

export type UnitKind = 'volume' | 'weight' | 'count';

interface UnitDef {
  kind: UnitKind;
  plural: string; // display form for amounts > 1
  aliases: string[]; // matched after lowercasing, dropping a trailing '.', and singularKey()
}

/** Canonical unit → definition. The keys are what Ingredient.unit stores. */
export const UNITS: Record<string, UnitDef> = {
  tsp: { kind: 'volume', plural: 'tsp', aliases: ['tsp', 'teaspoon', 'tspn'] },
  tbsp: { kind: 'volume', plural: 'tbsp', aliases: ['tbsp', 'tbs', 'tbl', 'tablespoon', 'tblsp'] },
  cup: { kind: 'volume', plural: 'cups', aliases: ['cup'] },
  ml: { kind: 'volume', plural: 'ml', aliases: ['ml', 'milliliter', 'millilitre'] },
  l: { kind: 'volume', plural: 'l', aliases: ['l', 'liter', 'litre', 'ltr'] },
  g: { kind: 'weight', plural: 'g', aliases: ['g', 'gm', 'gram', 'gramme'] },
  kg: { kind: 'weight', plural: 'kg', aliases: ['kg', 'kilo', 'kilogram'] },
  oz: { kind: 'weight', plural: 'oz', aliases: ['oz', 'ounce'] },
  lb: { kind: 'weight', plural: 'lb', aliases: ['lb', 'pound'] },
  pinch: { kind: 'count', plural: 'pinches', aliases: ['pinch'] },
  dash: { kind: 'count', plural: 'dashes', aliases: ['dash'] },
  clove: { kind: 'count', plural: 'cloves', aliases: ['clove'] },
  can: { kind: 'count', plural: 'cans', aliases: ['can', 'tin'] },
  bunch: { kind: 'count', plural: 'bunches', aliases: ['bunch'] },
  sprig: { kind: 'count', plural: 'sprigs', aliases: ['sprig'] },
  stick: { kind: 'count', plural: 'sticks', aliases: ['stick'] },
  slice: { kind: 'count', plural: 'slices', aliases: ['slice'] },
  piece: { kind: 'count', plural: 'pieces', aliases: ['piece', 'pc', 'pcs'] },
  handful: { kind: 'count', plural: 'handfuls', aliases: ['handful'] },
};

/**
 * Plural-insensitive comparison key for one word (not for display).
 * Both sides of every lookup go through it, so "chillies", "chilies", "chilli" and "chili" all meet at "chily".
 */
export function singularKey(word: string): string {
  return word
    .replace(/ies$/, 'y')
    .replace(/i$/, 'y')
    .replace(/oes$/, 'o')
    .replace(/(ch|sh|ss|x)es$/, '$1')
    .replace(/([^s])s$/, '$1');
}

const UNIT_BY_ALIAS = new Map(
  Object.entries(UNITS).flatMap(([unit, def]) => def.aliases.map((a) => [singularKey(a), unit] as const)),
);

/** Canonical unit for a written unit word ("Tbsp.", "cups", "grams"), or null. */
export function toUnit(word: string): string | null {
  return UNIT_BY_ALIAS.get(singularKey(word.toLowerCase().replace(/\.$/, ''))) ?? null;
}

const VULGAR: Record<string, number> = {
  '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅕': 1 / 5, '⅖': 2 / 5, '⅗': 3 / 5,
  '⅘': 4 / 5, '⅙': 1 / 6, '⅚': 5 / 6, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8,
};
const V = `[${Object.keys(VULGAR).join('')}]`;
const SLASH = '\\s*[/⁄]\\s*'; // ASCII slash or U+2044 fraction slash

// Tried in order; the first match wins. Each returns the value of its match.
const QTY_PATTERNS: [RegExp, (m: RegExpMatchArray) => number][] = [
  [new RegExp(`^(\\d+)\\s+(\\d+)${SLASH}(\\d+)`), (m) => +m[1]! + +m[2]! / +m[3]!], // 1 1/2
  [new RegExp(`^(\\d+)${SLASH}(\\d+)`), (m) => +m[1]! / +m[2]!], // 1/2
  [new RegExp(`^(\\d+)?\\s*(${V})`), (m) => (m[1] ? +m[1] : 0) + VULGAR[m[2]!]!], // 1½, 1 ½, ½
  [/^(\d+(?:\.\d+)?|\.\d+)/, (m) => +m[1]!], // 2, 1.5, .5
];

/** Leading quantity of `s` and the text after it, or null when `s` doesn't start with one. */
export function parseQuantity(s: string): { value: number; rest: string } | null {
  for (const [re, toValue] of QTY_PATTERNS) {
    const m = s.match(re);
    if (!m) continue;
    const value = toValue(m);
    if (!Number.isFinite(value) || value <= 0) return null; // 1/0, 0
    let rest = s.slice(m[0].length);
    // shortcut: a range ("2-3", "2 to 3") keeps its lower bound; upgrade if recipes need min/max amounts.
    const range = rest.match(/^\s*(?:-|–|to\s)\s*/);
    if (range) {
      const upper = parseQuantity(rest.slice(range[0].length));
      if (upper) rest = upper.rest;
    }
    return { value, rest };
  }
  return null;
}

export interface ParsedLine {
  qty: number | null; // null = "to taste" / no amount
  unit: string | null; // canonical unit (key of UNITS)
  name: string; // the rest, as written
}

/** Parses one free-text ingredient line. Never throws; unparseable text becomes the name with qty null. */
export function parseIngredientLine(line: string): ParsedLine {
  let text = line.trim().replace(/\s+/g, ' ');
  let qty: number | null = null;

  const q = parseQuantity(text);
  if (q) {
    qty = q.value;
    text = q.rest.trim();
  }

  // "200g" and "2 cups": the unit word, attached or not.
  // "a pinch of salt": an article stands for 1, but only before a unit ("a few leaves" has no amount).
  const m = text.match(/^([a-zA-Z]+\.?)(?:\s+|$)/);
  const article = qty === null ? text.match(/^an? ([a-zA-Z]+\.?)(?:\s+|$)/i) : null;
  let unit: string | null = null;
  let unitWord = '';
  let rest = text;
  if (m && toUnit(m[1]!)) {
    [unitWord, unit, rest] = [m[1]!, toUnit(m[1]!), text.slice(m[0].length)];
  } else if (article && toUnit(article[1]!)) {
    [unitWord, unit, rest, qty] = [article[1]!, toUnit(article[1]!), text.slice(article[0].length), 1];
  }

  rest = rest.replace(/^of\s+/i, '').trim();
  // "4 cloves" alone: the unit word was the ingredient itself.
  if (unit && !rest) [unit, rest] = [null, unitWord];
  return { qty, unit, name: rest };
}
