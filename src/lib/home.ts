// CookbookHome logic: client-side search and filters over the user's cached recipes (docs/UI-PLAN.md §2).
import type { Recipe } from '@/types/recipe';

export interface HomeFilters {
  query: string;
  cookbookId: string | null; // null = All
  quick: boolean; // prep + cook ≤ 30 min
  makeAhead: boolean; // holdsWell
}

export const QUICK_MINUTES = 30;
export const NO_FILTERS: HomeFilters = { query: '', cookbookId: null, quick: false, makeAhead: false };

export const totalMinutes = (r: Recipe) => r.prepMinutes + r.cookMinutes;
export const liveRecipes = (recipes: Recipe[]) => recipes.filter((r) => !r.deleted);

function searchText(r: Recipe): string {
  const names = r.blocks.flatMap((b) => (b.type === 'ingredient_group' ? b.ingredients.map((i) => i.name) : []));
  return [r.title, ...names].join(' ').toLowerCase();
}

/** Live recipes matching every filter; every search word must appear in the title or an ingredient name. */
export function visibleRecipes(recipes: Recipe[], f: HomeFilters): Recipe[] {
  const words = f.query.toLowerCase().split(/\s+/).filter(Boolean);
  return liveRecipes(recipes)
    .filter(
      (r) =>
        (!f.cookbookId || r.cookbookId === f.cookbookId) &&
        (!f.quick || totalMinutes(r) <= QUICK_MINUTES) &&
        (!f.makeAhead || r.holdsWell) &&
        (!words.length || words.every((w) => searchText(r).includes(w))),
    )
    .sort((a, b) => (b.updatedAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? 0)); // recently edited first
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
