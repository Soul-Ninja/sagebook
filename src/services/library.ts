// Fetches the recipe library when it is first needed and keeps it for the visit. The service worker keeps the files
// (vite.config.ts), so what was opened once also opens offline.
import indexUrl from '@/data/library/index.json?url';
import { STARTERS } from '@/data/starters';
import { fromRow, fullRecipe, LIBRARY_PREFIX, mixed, today, type IndexRow, type LibraryRecipe, type Page } from '@/lib/library';
import type { Recipe } from '@/types/recipe';

const SHARDS = Object.values(import.meta.glob<string>('../data/library/recipes-*.json', { query: '?url', import: 'default', eager: true })); // in name order

/** Each file once; a failed one is asked for again next time. */
const asked = new Map<string, Promise<unknown>>();
function file<T>(url: string): Promise<T> {
  let p = asked.get(url);
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`Library file: ${r.status}`);
      return r.json() as Promise<unknown>;
    });
    p.catch(() => asked.delete(url));
    asked.set(url, p);
  }
  return p as Promise<T>;
}

/** Where the Sagebook kitchen's own recipes belong: [course, cuisine, no meat, no egg]. */
const KITCHEN: Record<string, [string, string, boolean, boolean]> = {
  'starter-tadka-dal': ['main', 'Indian', true, true],
  'starter-buttermilk-pancakes': ['breakfast', 'American', true, false],
  'starter-lemon-herb-chicken': ['main', '', false, true],
  'starter-tomato-basil-pasta': ['main', 'Italian', true, true],
  'starter-chana-masala': ['main', 'Indian', true, true],
  'starter-banana-bread': ['dessert', 'American', true, false],
  'starter-green-shakshuka': ['breakfast', 'Middle Eastern', true, false],
  'starter-overnight-oats': ['breakfast', '', true, true],
};

let ready: LibraryRecipe[] | null = null;
/** The library if it is here already, so a page that comes back draws at once. */
export const loadedLibrary = () => ready;

export async function loadLibrary(): Promise<LibraryRecipe[]> {
  if (ready) return ready;
  const rows = await file<IndexRow[]>(indexUrl);
  const own = STARTERS.map((recipe): LibraryRecipe => {
    const [course, cuisine, noMeat, noEgg] = KITCHEN[recipe.id] ?? ['main', '', false, false];
    return { recipe, course: [course], cuisine: cuisine ? [cuisine] : [], level: 1, noMeat, noEgg };
  });
  return (ready ??= mixed([...own, ...rows.map(fromRow)], today()));
}

/** A library recipe with its amounts and method, and who made its photo. Null = no such recipe. */
export async function loadLibraryRecipe(id: string): Promise<{ recipe: Recipe; photo?: Page['photo'] } | null> {
  const entry = (await loadLibrary()).find((r) => r.recipe.id === id);
  if (!entry) return null;
  const n = Number(id.slice(LIBRARY_PREFIX.length));
  const page = (await file<Record<string, Page>>(SHARDS[n % SHARDS.length]!))[n];
  return page ? { recipe: fullRecipe(entry, page), photo: page.photo } : null;
}
