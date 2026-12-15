import { lookupCanonical, normalizeName } from '@/engine/canonical';
import type { Ingredient, Recipe } from '@/types/recipe';

/** Step number (1-based, steps only) and id. */
export interface StepRef {
  id: string;
  number: number;
}

const words = (text: string) => normalizeName(text.replace(/,/g, ' '));

function mentions(stepWords: string[], phrase: string[]): boolean {
  if (!phrase.length) return false;
  for (let i = 0; i + phrase.length <= stepWords.length; i++) {
    if (phrase.every((w, j) => stepWords[i + j] === w)) return true;
  }
  return false;
}

/**
 * Which steps use each ingredient: the ones linked to it in the editor, plus any step whose text
 * names it: as written ("red lentils"), by its last word ("lentils"), or by a dictionary name for the same
 * ingredient ("garlic" for "garlic cloves"). Ingredients no step uses map to [].
 */
export function ingredientThreads(recipe: Pick<Recipe, 'blocks'>): Map<string, StepRef[]> {
  const steps: (StepRef & { ids: Set<string>; words: string[] })[] = [];
  const ingredients: Ingredient[] = [];
  for (const b of recipe.blocks) {
    if (b.type === 'ingredient_group') ingredients.push(...b.ingredients);
    if (b.type === 'step') steps.push({ id: b.id, number: steps.length + 1, ids: new Set(b.ingredientIds), words: words(b.text) });
  }
  const threads = new Map<string, StepRef[]>();
  for (const ing of ingredients) {
    const full = normalizeName(ing.name);
    const phrases = [full, full.slice(-1), ...(lookupCanonical(ing.name)?.aliases.map(normalizeName) ?? [])];
    threads.set(
      ing.id,
      steps.filter((s) => s.ids.has(ing.id) || phrases.some((p) => mentions(s.words, p))).map(({ id, number }) => ({ id, number })),
    );
  }
  return threads;
}
