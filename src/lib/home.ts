// CookbookHome logic: client-side search and filters over the user's cached recipes (docs/UI-PLAN.md §2).
import type { Recipe } from '@/types/recipe';
import { estimateMinutes } from './duration';

export interface HomeFilters {
  query: string;
  cookbookId: string | null; // null = All
  quick: boolean; // prep + cook ≤ 30 min
  makeAhead: boolean; // holdsWell
}

export const QUICK_MINUTES = 30;
export const NO_FILTERS: HomeFilters = { query: '', cookbookId: null, quick: false, makeAhead: false };

/** Prep + cook; when the recipe states neither, the times named in its steps (`about`). 0 = unknown. */
export function totalMinutes(r: Recipe): { minutes: number; about: boolean } {
  const stated = r.prepMinutes + r.cookMinutes;
  if (stated) return { minutes: stated, about: false };
  return { minutes: estimateMinutes(r.blocks.flatMap((b) => (b.type === 'step' ? b.text : []))), about: true };
}
/** Unknown is not quick. */
const isQuick = (r: Recipe) => {
  const { minutes } = totalMinutes(r);
  return minutes > 0 && minutes <= QUICK_MINUTES;
};
export const liveRecipes = (recipes: Recipe[]) => recipes.filter((r) => !r.deleted);

function searchText(r: Recipe): string {
  const names = r.blocks.flatMap((b) => (b.type === 'ingredient_group' ? b.ingredients.map((i) => i.name) : []));
  return [r.title, ...names].join(' ').toLowerCase();
}

export type RecipeOrder = 'recent' | 'az' | 'quickest';
const ORDERS: Record<RecipeOrder, (a: Recipe, b: Recipe) => number> = {
  recent: (a, b) => (b.updatedAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? 0), // last edited first
  az: (a, b) => a.title.localeCompare(b.title),
  quickest: (a, b) => (totalMinutes(a).minutes || Infinity) - (totalMinutes(b).minutes || Infinity) || a.title.localeCompare(b.title), // unknown last
};

/** Live recipes matching every filter; every search word must appear in the title or an ingredient name. */
export function visibleRecipes(recipes: Recipe[], f: HomeFilters, order: RecipeOrder = 'recent'): Recipe[] {
  const words = f.query.toLowerCase().split(/\s+/).filter(Boolean);
  return liveRecipes(recipes)
    .filter(
      (r) =>
        (!f.cookbookId || r.cookbookId === f.cookbookId) &&
        (!f.quick || isQuick(r)) &&
        (!f.makeAhead || r.holdsWell) &&
        (!words.length || words.every((w) => searchText(r).includes(w))),
    )
    .sort(ORDERS[order]);
}

/**
 * Which empty state to show when nothing is visible (UI-PLAN §2: three empties, three designs).
 * 'filtered' never offers "create": the recipe the user wants may exist behind the filter.
 */
export function emptyKind(recipes: Recipe[], f: HomeFilters): 'never' | 'scope' | 'filtered' {
  const live = liveRecipes(recipes);
  if (!live.length) return 'never';
  const filtering = Boolean(f.query.trim()) || f.quick || f.makeAhead;
  if (!filtering && f.cookbookId && !live.some((r) => r.cookbookId === f.cookbookId)) return 'scope';
  return 'filtered';
}
