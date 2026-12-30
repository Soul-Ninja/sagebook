// Curated ingredient dictionary: written name → canonicalId + default scaleMode + default tasteTags.
// Defaults only: the editor's one-tap override can change any of them per ingredient.
import type { ScaleMode, TasteTag } from '../types/recipe';
import { singularKey } from './units';

export interface CanonicalEntry {
  id: string;
  scaleMode: ScaleMode;
  tasteTags?: TasteTag[];
  aliases: string[]; // written forms; plurals are folded by singularKey, other spellings must be listed
}

const heat: TasteTag[] = ['heat'];
const rich: TasteTag[] = ['richness'];
const aroma: TasteTag[] = ['aromatic'];

export const CANONICAL: CanonicalEntry[] = [
  // Seasoning & heat — dampened so big batches aren't over-seasoned
  { id: 'salt', scaleMode: 'dampened', aliases: ['salt', 'sea salt', 'table salt', 'kosher salt', 'rock salt', 'namak'] },
  { id: 'black-pepper', scaleMode: 'dampened', tasteTags: heat, aliases: ['black pepper', 'ground pepper', 'peppercorn', 'kali mirch'] }, // not bare 'pepper': bell peppers
  { id: 'red-chili-powder', scaleMode: 'dampened', tasteTags: heat, aliases: ['red chili powder', 'red chilli powder', 'chili powder', 'chilli powder', 'cayenne', 'cayenne pepper', 'kashmiri chili', 'kashmiri chilli', 'lal mirch'] },
  { id: 'chili-flakes', scaleMode: 'dampened', tasteTags: heat, aliases: ['chili flakes', 'chilli flakes', 'red pepper flakes', 'crushed red pepper'] },
  { id: 'chili', scaleMode: 'discrete', tasteTags: heat, aliases: ['chili', 'chilli', 'chile', 'green chili', 'green chilli', 'red chili', 'red chilli', 'dried red chili', 'dried red chilli', 'hari mirch', 'serrano', 'jalapeno', 'jalapeño'] }, // whole chilies
  { id: 'paprika', scaleMode: 'dampened', tasteTags: heat, aliases: ['paprika', 'smoked paprika'] },
  // Spices — dampened, aromatic
  { id: 'turmeric', scaleMode: 'dampened', tasteTags: aroma, aliases: ['turmeric', 'haldi'] },
  { id: 'cumin', scaleMode: 'dampened', tasteTags: aroma, aliases: ['cumin', 'cumin seed', 'jeera', 'ground cumin'] },
  { id: 'coriander-ground', scaleMode: 'dampened', tasteTags: aroma, aliases: ['coriander powder', 'ground coriander', 'coriander seed', 'dhania powder'] },
  { id: 'garam-masala', scaleMode: 'dampened', tasteTags: aroma, aliases: ['garam masala'] },
  { id: 'mustard-seeds', scaleMode: 'dampened', tasteTags: aroma, aliases: ['mustard seed', 'rai', 'sarson'] },
  { id: 'asafoetida', scaleMode: 'dampened', tasteTags: aroma, aliases: ['asafoetida', 'hing'] },
  { id: 'fenugreek', scaleMode: 'dampened', tasteTags: aroma, aliases: ['fenugreek', 'kasuri methi', 'methi'] },
  { id: 'cloves', scaleMode: 'dampened', tasteTags: aroma, aliases: ['clove', 'laung'] },
  { id: 'cardamom', scaleMode: 'discrete', tasteTags: aroma, aliases: ['cardamom', 'cardamom pod', 'elaichi'] },
  { id: 'bay-leaf', scaleMode: 'discrete', tasteTags: aroma, aliases: ['bay leaf', 'bay leaves', 'tej patta'] },
  { id: 'cinnamon-stick', scaleMode: 'fixed', tasteTags: aroma, aliases: ['cinnamon stick', 'dalchini'] },
  { id: 'cinnamon', scaleMode: 'dampened', tasteTags: aroma, aliases: ['cinnamon', 'ground cinnamon'] },
  { id: 'curry-leaves', scaleMode: 'dampened', tasteTags: aroma, aliases: ['curry leaf', 'curry leaves', 'kadi patta'] },
  { id: 'vanilla', scaleMode: 'dampened', tasteTags: aroma, aliases: ['vanilla', 'vanilla extract', 'vanilla essence'] },
  // Aromatics — whole units
  { id: 'garlic', scaleMode: 'discrete', tasteTags: aroma, aliases: ['garlic', 'garlic clove', 'lahsun'] },
  { id: 'ginger', scaleMode: 'dampened', tasteTags: aroma, aliases: ['ginger', 'adrak', 'ginger garlic paste'] },
  { id: 'onion', scaleMode: 'discrete', aliases: ['onion', 'red onion', 'pyaz', 'shallot'] },
  { id: 'tomato', scaleMode: 'discrete', aliases: ['tomato', 'tamatar'] },
  { id: 'cilantro', scaleMode: 'linear', tasteTags: aroma, aliases: ['cilantro', 'coriander', 'coriander leaves', 'dhania'] },
  // Fats — dampened richness for butter/ghee, linear for bulk liquids
  { id: 'butter', scaleMode: 'dampened', tasteTags: rich, aliases: ['butter', 'unsalted butter', 'salted butter'] },
  { id: 'ghee', scaleMode: 'dampened', tasteTags: rich, aliases: ['ghee', 'clarified butter'] },
  { id: 'oil', scaleMode: 'linear', tasteTags: rich, aliases: ['oil', 'vegetable oil', 'olive oil', 'mustard oil', 'sunflower oil', 'cooking oil'] },
  { id: 'cream', scaleMode: 'linear', tasteTags: rich, aliases: ['cream', 'heavy cream', 'fresh cream', 'malai'] },
  { id: 'coconut-milk', scaleMode: 'linear', tasteTags: rich, aliases: ['coconut milk'] },
  { id: 'cheese', scaleMode: 'linear', tasteTags: rich, aliases: ['cheese', 'cheddar', 'mozzarella', 'parmesan'] },
  // Leavening — f^0.8
  { id: 'baking-powder', scaleMode: 'leavening', aliases: ['baking powder'] },
  { id: 'baking-soda', scaleMode: 'leavening', aliases: ['baking soda', 'bicarbonate of soda', 'soda bicarb', 'bicarb'] },
  { id: 'yeast', scaleMode: 'leavening', aliases: ['yeast', 'instant yeast', 'active dry yeast'] },
  // Bulk — linear
  { id: 'flour', scaleMode: 'linear', aliases: ['flour', 'all purpose flour', 'maida', 'atta', 'wheat flour'] },
  { id: 'sugar', scaleMode: 'linear', aliases: ['sugar', 'brown sugar', 'caster sugar', 'jaggery'] },
  { id: 'rice', scaleMode: 'linear', aliases: ['rice', 'basmati', 'basmati rice'] },
  { id: 'lentils', scaleMode: 'linear', aliases: ['lentil', 'dal', 'daal', 'toor dal', 'moong dal', 'masoor dal', 'chana dal'] },
  { id: 'milk', scaleMode: 'linear', aliases: ['milk', 'whole milk', 'doodh'] },
  { id: 'yogurt', scaleMode: 'linear', aliases: ['yogurt', 'yoghurt', 'curd', 'dahi'] },
  { id: 'paneer', scaleMode: 'linear', aliases: ['paneer', 'cottage cheese'] },
  { id: 'chicken', scaleMode: 'linear', aliases: ['chicken', 'chicken breast', 'chicken thigh'] },
  { id: 'egg', scaleMode: 'discrete', aliases: ['egg'] },
  { id: 'potato', scaleMode: 'discrete', aliases: ['potato', 'aloo'] },
  { id: 'water', scaleMode: 'linear', aliases: ['water'] },
  { id: 'lemon-juice', scaleMode: 'dampened', aliases: ['lemon juice', 'lime juice', 'nimbu'] }, // not bare 'lemon': whole fruit, zest
];

/** Lowercased words with plurals folded; drops "(notes)", ", prep notes" and punctuation. */
export function normalizeName(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .split(',')[0]!
    .replace(/[^\p{L}\p{N}\s]/gu, ' ') // hyphens etc. → spaces ("all-purpose" → "all purpose")
    .split(/\s+/)
    .filter(Boolean)
    .map(singularKey);
}

const INDEX = CANONICAL.flatMap((entry) => entry.aliases.map((alias) => ({ entry, words: normalizeName(alias) })));

export function containsPhrase(words: string[], phrase: string[]): boolean {
  for (let i = 0; i + phrase.length <= words.length; i++) {
    if (phrase.every((w, j) => words[i + j] === w)) return true;
  }
  return false;
}

/**
 * Best dictionary match for a written ingredient name, or null.
 * The longest matching alias wins ("garlic cloves" → garlic, "cloves" → cloves);
 * ties go to the entry listed first, so results never depend on input order.
 */
export function lookupCanonical(name: string): CanonicalEntry | null {
  const words = normalizeName(name);
  let best: { entry: CanonicalEntry; len: number } | null = null;
  for (const { entry, words: phrase } of INDEX) {
    if (phrase.length > (best?.len ?? 0) && containsPhrase(words, phrase)) best = { entry, len: phrase.length };
  }
  return best?.entry ?? null;
}

/** Ingredient defaults for a name: dictionary values, or plain linear scaling when unknown. */
export function ingredientDefaults(name: string): { canonicalId?: string; scaleMode: ScaleMode; tasteTags?: TasteTag[] } {
  const entry = lookupCanonical(name);
  if (!entry) return { scaleMode: 'linear' };
  return { canonicalId: entry.id, scaleMode: entry.scaleMode, ...(entry.tasteTags && { tasteTags: [...entry.tasteTags] }) };
}
