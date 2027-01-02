// Questions about the cook's saved recipes, answered on the device without AI. The only part of the Sage that knows about the cookbook.
import { CANONICAL, containsPhrase, lookupCanonical, normalizeName } from '@/engine/canonical';
import { parseIngredientLine } from '@/engine/units';
import { liveRecipes, NO_FILTERS, QUICK_MINUTES, visibleRecipes } from '@/lib/home';
import { ANY, searchLibrary, type LibraryRecipe } from '@/lib/library';
import { allIngredients } from '@/lib/scaling';
import type { Ingredient, Recipe } from '@/types/recipe';

export type CookbookQuestion = { kind: 'ingredients'; asked: string; names: string[] } | { kind: 'similar' } | { kind: 'find'; asked: string; quick: boolean };

export interface CookbookAnswer {
  text: string;
  /** Best first. `why` is the line under the title. */
  found: { recipe: Recipe; why: string }[];
  /** What to send the Sage for a new recipe instead. */
  write?: string;
}

const SHOWN = 4;

const WITH = [
  /^(?:so )?what (?:else )?(?:can|could|should|do) (?:i|we) (?:make|cook|prepare|do) (?:with|using|from|out of) (.+)$/i,
  /^what (?:recipes?|dish(?:es)?) (?:can|could) (?:i|we) (?:make|cook) (?:with|using|from) (.+)$/i,
  /^(?:i|we)(?:'ve| have)(?: only)?(?: got)? (.+?)[.,;:!?]*\s+(?:so )?what (?:can|could|should) (?:i|we) (?:make|cook|prepare)(?: with (?:it|them|that|these|this))?$/i,
  /^(?:which|what) (?:of )?(?:my )?(?:saved )?recipes (?:use|have|need|contain) (.+)$/i,
];
const FIND = [
  /^(?:please )?(?:find|show|open|search|look)(?: me| for| up)* (?:(?:all|any)(?: of)? )?my (.+?)(?: recipes?)?$/i,
  /^(?:do i have|have i (?:got|saved)|is there)(?: already)? (?:an?|any|my) (?:recipes? (?:for|with|of) (.+)|(.+?) recipes?)(?: (?:in my cookbook|saved|already))?$/i,
];
/** Without "my", or about the library itself: any recipe will do. */
const BROWSE = /^(?:please )?(?:find|show|search|look)(?: me| for| up)* (?:(?:some|any|an?) )?(.+?) recipes?$/i;
const SIMILAR = /^(?:(?:find|show|search)(?: me| for)* |do i have |have i (?:got|saved) |(?:is|are) there )?(?:any |anything |something |my |other |recipes? |saved )*(?:similar(?: (?:recipes?|ones?|dish(?:es)?|to this(?: one)?))*|(?:recipes? )?like (?:this|it)(?: one)?)(?: (?:in my cookbook|saved))?$/i;

/** A condition the search can't check goes to the Sage instead. */
const CONDITION = /\b(?:but|without|no|not|except|if|because|under|less|more|than|vegan|vegetarian|healthy|allerg\w*|free)\b/i;
const FILLER = /^(?:(?:some|any|my|the|a|an|few|bit|lot|lots|of|this|that|these|those|it|them|only|just|leftover|left|over|fresh)\s+)+/i;
const TAIL = /\s+(?:for|tonight|today|tomorrow|now|right now|in|at home|left)(?:\s.*)?$/i;

/** What a message asks of the cookbook; null when it is something else, or more than a search can answer. */
export function cookbookQuestion(message: string): CookbookQuestion | null {
  const t = message.trim().replace(/’/g, "'").replace(/[\s?.!]+$/, '');
  if (!t || t.length > 200 || t.includes('\n') || CONDITION.test(t)) return null;
  if (SIMILAR.test(t)) return { kind: 'similar' };
  const named = WITH.map((re) => t.match(re)?.[1]).find(Boolean);
  if (named) {
    const asked = named.replace(TAIL, '');
    const names = asked.split(/\s*(?:[,;&+]|\band\b)\s*/i).map((s) => parseIngredientLine(s.replace(FILLER, '')).name.replace(FILLER, '').trim()).filter((s) => s && !/^(?:this|that|these|those|it|them|leftovers?)$/i.test(s));
    return names.length ? { kind: 'ingredients', asked, names } : null;
  }
  const m = FIND.map((re) => t.match(re)).find(Boolean) ?? t.match(BROWSE);
  const said = (m?.[1] ?? m?.[2])?.trim();
  if (!said) return null;
  const quick = /\b(?:quick|fast)\b/i.test(said);
  return { kind: 'find', asked: said.replace(/\b(?:quick|fast|saved)\b/gi, '').replace(/\s+/g, ' ').trim(), quick };
}

/** In nearly every dish, so sharing one says little about it. Ground spices and salt are the `dampened` ones. */
const EVERYDAY = new Set(['oil', 'water', 'onion', 'garlic', 'tomato', 'chili', 'cilantro', 'cardamom', 'bay-leaf', 'cinnamon-stick', 'sugar', ...CANONICAL.filter((e) => e.scaleMode === 'dampened').map((e) => e.id)]);

interface Food {
  name: string;
  id?: string;
  words: string[];
}
const foodOf = (name: string, id = lookupCanonical(name)?.id): Food => ({ name: name.split(/[,(]/)[0]!.trim(), id, words: normalizeName(name) });
const foodsOf = (ingredients: Pick<Ingredient, 'name' | 'canonicalId'>[]) => ingredients.filter((i) => i.name.trim()).map((i) => foodOf(i.name, i.canonicalId));
const read = new WeakMap<Recipe, Food[]>();
/** Read once per recipe: the library has over a thousand. */
function foodsIn(r: Recipe): Food[] {
  let foods = read.get(r);
  if (!foods) read.set(r, (foods = foodsOf(allIngredients(r))));
  return foods;
}
const everyday = (f: Food) => f.id !== undefined && EVERYDAY.has(f.id);
const isStock = (f: Food) => f.words.some((w) => w === 'stock' || w === 'broth');

function same(a: Food, b: Food): boolean {
  if (isStock(a) !== isStock(b)) return false; // chicken stock is not chicken
  if (a.id && b.id) return a.id === b.id;
  return containsPhrase(a.words, b.words) || containsPhrase(b.words, a.words);
}

const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const unique = (names: string[]) => [...new Set(names.map((n) => n.toLowerCase()))];

/** Recipes using at least half of the named foods, and one that isn't in every dish anyway. Most used first, then fewest extras. */
function byIngredients(recipes: Recipe[], names: string[]) {
  const asked = names.map((n) => foodOf(n));
  const main = asked.some((f) => !everyday(f));
  return recipes
    .map((recipe) => {
      const foods = foodsIn(recipe);
      const used = asked.filter((f) => foods.some((g) => same(f, g)));
      const extra = unique(foods.filter((g) => !everyday(g) && !asked.some((f) => same(f, g))).map((g) => g.name));
      return { recipe, used, extra };
    })
    .filter(({ used }) => used.length * 2 >= asked.length && (!main || used.some((f) => !everyday(f))))
    .sort((a, b) => b.used.length - a.used.length || a.extra.length - b.extra.length)
    .map(({ recipe, used, extra }) => ({
      recipe,
      why: `Uses ${used.length === asked.length && asked.length > 1 ? (asked.length === 2 ? 'both' : `all ${asked.length}`) : list(unique(used.map((f) => f.name)))}${extra.length ? `. Also needs ${list(extra.length > 3 ? [...extra.slice(0, 3), `${extra.length - 3} more`] : extra)}` : ''}`,
    }));
}

/** Recipes sharing at least a fifth of their telling ingredients with this one. */
function similar(recipes: Recipe[], ingredients: Pick<Ingredient, 'name' | 'canonicalId'>[]) {
  const mine = foodsOf(ingredients).filter((f) => !everyday(f));
  return recipes
    .map((recipe) => {
      const theirs = foodsIn(recipe).filter((f) => !everyday(f));
      const shared = mine.filter((f) => theirs.some((g) => same(f, g)));
      return { recipe, shared, score: shared.length / (mine.length + theirs.length - shared.length || 1) };
    })
    .filter(({ score }) => score >= 0.2)
    .sort((a, b) => b.score - a.score)
    .map(({ recipe, shared }) => ({ recipe, why: `Also uses ${list(unique(shared.map((f) => f.name)).slice(0, 4))}` }));
}

function byName(recipes: Recipe[], asked: string, quick: boolean) {
  const search = (query: string) => visibleRecipes(recipes, { ...NO_FILTERS, query, quick });
  const found = search(asked);
  return (found.length ? found : search(normalizeName(asked).join(' '))).map((recipe) => ({ recipe, why: '' })); // "eggs" is written "egg" somewhere
}

/**
 * The answer from the cook's own recipes first, filled up from the recipe library. `current` is the recipe being talked about: never its own match.
 */
export function askCookbook(q: CookbookQuestion, recipes: Recipe[], library: LibraryRecipe[], current: { id: string; ingredients: Pick<Ingredient, 'name' | 'canonicalId'>[] }): CookbookAnswer {
  const search = (from: Recipe[]) => {
    const others = liveRecipes(from).filter((r) => r.id !== current.id);
    return q.kind === 'ingredients' ? byIngredients(others, q.names) : q.kind === 'similar' ? similar(others, current.ingredients) : byName(others, q.asked, q.quick);
  };
  const own = search(recipes);
  const titles = new Set(recipes.map((r) => r.title)); // a saved library recipe keeps its title
  const others = own.length < SHOWN ? library.filter((r) => !titles.has(r.recipe.title)) : [];
  const more = (q.kind === 'find'
    ? searchLibrary(others, { ...ANY, query: q.asked, minutes: q.quick ? QUICK_MINUTES : 0 }).map(({ recipe }) => ({ recipe, why: '' }))
    : search(others.map((r) => r.recipe))
  ).slice(0, SHOWN - own.length);
  const found = [...own.slice(0, SHOWN), ...more];
  const what = q.kind === 'find' ? [q.quick && 'quick', q.asked].filter(Boolean).join(' ') : '';
  const about = q.kind === 'ingredients' ? `with ${list(q.names)}` : q.kind === 'similar' ? 'like this one' : `for “${what}”`;
  const count = own.length > SHOWN ? ` ${own.length} fit; here are the closest ${SHOWN}.` : '';
  const text = own.length
    ? `From your cookbook${more.length ? ' and the recipe library' : ''}, ${about}:${count}`
    : more.length
      ? `From the recipe library, ${about}:`
      : `Nothing ${about} in your recipes${library.length ? ' or the library' : ''} yet.`;
  const write = q.kind === 'ingredients' ? `Write a recipe with ${q.asked}.` : q.kind === 'find' ? `Write a recipe for ${/^(?:quick)?$/.test(what) ? 'a quick dinner' : what}.` : undefined;
  return { text, found, ...(write && { write }) };
}
