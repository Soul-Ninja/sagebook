// The recipe library: about 1,100 recipes from the Wikibooks Cookbook (CC BY-SA 4.0), built by scripts/build-library.mjs.
// Pure: what an entry means, how it becomes a Recipe, search and filters. Loading is in services/library.ts.
import { containsPhrase, normalizeName } from '@/engine/canonical';
import { isStarter, starterCopy, toIngredient } from '@/data/starters';
import { totalMinutes } from '@/lib/home';
import type { Block, Recipe, RecipeDraft } from '@/types/recipe';
import { timerIn } from './duration';

export const LIBRARY_PREFIX = 'library-';
export const LIBRARY_AUTHOR = 'wikibooks';
export const isLibrary = (id: string) => id.startsWith(LIBRARY_PREFIX);
/** Library and kitchen recipes are read-only pages; everything else is the cook's own. */
export const recipeHref = (id: string) => `${isLibrary(id) || isStarter(id) ? '/explore' : '/r'}/${encodeURIComponent(id)}`;

/** One row of index.json; the order is the build script's. */
export type IndexRow = [id: number, title: string, serves: number, minutes: number, flags: number, level: number, course: string, cuisine: string, foods: string, photo: string];
/** One recipe in recipes-NN.json. */
export interface Page {
  tagline?: string;
  prep?: number;
  makes?: string;
  /** Group name first, then its lines. */
  groups: string[][];
  steps: string[];
  tips?: string[];
  photo?: [file: string, by: string, licence: string];
}

export type Level = 0 | 1 | 2 | 3; // 0 = the page doesn't say
export interface LibraryRecipe {
  /** Enough for a card and for searching: names without amounts, no method. */
  recipe: Recipe;
  course: string[];
  cuisine: string[];
  level: Level;
  noMeat: boolean;
  noEgg: boolean;
}

export const COURSES: [key: string, label: string][] = [['breakfast', 'Breakfast'], ['main', 'Main dishes'], ['soup', 'Soups & stews'], ['snack', 'Snacks & starters'], ['side', 'Sides'], ['salad', 'Salads'], ['bread', 'Breads'], ['dessert', 'Sweets & baking'], ['drink', 'Drinks'], ['sauce', 'Sauces & dips']];
export const LEVELS = ['', 'Easy', 'Medium', 'Hard'] as const;
export const TIMES = [15, 30, 60, 120] as const;

/** Commons makes thumbnails in a few fixed widths only; 500 and 960 are two of them. */
const photoUrl = (path: string, width: 500 | 960) => `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}/${width}px-${path.slice(path.lastIndexOf('/') + 1)}`;
export const bigPhoto = (url: string) => url.replace('/500px-', '/960px-');

export function fromRow([n, title, serves, minutes, flags, level, course, cuisine, foods, photo]: IndexRow): LibraryRecipe {
  const id = `${LIBRARY_PREFIX}${n}`;
  const guessed = Boolean(flags & 1);
  return {
    recipe: {
      id,
      cookbookId: '',
      authorId: LIBRARY_AUTHOR,
      title,
      baseServings: serves,
      prepMinutes: 0,
      cookMinutes: guessed ? 0 : minutes,
      makeAheadHours: 0,
      holdsWell: false,
      source: { type: 'url', url: `https://en.wikibooks.org/?curid=${n}` },
      blocks: [
        { type: 'ingredient_group', id: `${id}-g`, name: 'Ingredients', ingredients: foods.split('|').map((name, i) => ({ id: `${id}-f${i}`, qty: null, unit: null, name, scaleMode: 'linear' })) },
        // A time added up from the steps reads as "About 40 min" everywhere, the same as for a cook's own recipe.
        ...(guessed && minutes ? [{ type: 'step' as const, id: `${id}-t`, text: `${minutes} minutes` }] : []),
      ],
      canonicalIds: [],
      ...(photo && { photoUrl: photoUrl(photo, 500) }),
      updatedAt: { seconds: 0, nanoseconds: 0 },
    },
    course: course.split(' '),
    cuisine: cuisine ? cuisine.split('|') : [],
    level: level as Level,
    noMeat: Boolean(flags & 2),
    noEgg: Boolean(flags & 4),
  };
}

/** The whole recipe, in the same shape as the cook's own, so scaling, cooking and saving work as they do there. */
export function fullRecipe({ recipe }: LibraryRecipe, page: Page): Recipe {
  const { id } = recipe;
  const groups = page.groups.map(([name, ...lines], g): Block & { type: 'ingredient_group' } => ({
    type: 'ingredient_group',
    id: `${id}-g${g}`,
    name: name || 'Ingredients',
    ingredients: lines.map((l, i) => toIngredient(l, `${id}-g${g}i${i}`)),
  }));
  const notes = [page.makes && `Makes ${page.makes}.`, ...(page.tips ?? [])].filter(Boolean).join('\n\n');
  const blocks: Block[] = [
    ...groups,
    ...page.steps.map((text, i): Block => {
      const timerSeconds = timerIn(text);
      return { type: 'step', id: `${id}-s${i}`, text, ...(timerSeconds && { timerSeconds }) };
    }),
    ...(notes ? [{ type: 'note' as const, id: `${id}-n`, text: notes }] : []),
  ];
  const prep = recipe.cookMinutes ? (page.prep ?? 0) : 0;
  return {
    ...recipe,
    ...(page.tagline && { riddle: page.tagline }),
    prepMinutes: prep,
    cookMinutes: recipe.cookMinutes - prep,
    blocks,
    canonicalIds: [...new Set(groups.flatMap((g) => g.ingredients.flatMap((i) => i.canonicalId ?? [])))],
  };
}

/** A recipe from the library or the kitchen as the cook's own. Its photo stays behind: a cook's photos are ones they uploaded. */
export function libraryCopy({ photoUrl: _photo, ...recipe }: Recipe, id: string, authorId: string, cookbookId: string): RecipeDraft {
  return starterCopy(recipe, id, authorId, cookbookId);
}
/** Recognises a copy saved before: by its source, or for the kitchen's recipes, which have none, by their name. */
export const isCopyOf = (original: Recipe) => (r: Recipe) => (original.source.url ? r.source.url === original.source.url : r.title === original.title);

export const fromWikibooks = (r: Pick<Recipe, 'source'>) => /^https:\/\/en\.wikibooks\.org\//.test(r.source.url ?? '');

// ---------- search and filters ----------

export interface LibraryFilters {
  query: string;
  course: string;
  cuisine: string;
  /** At most this many minutes; 0 = any. A recipe that doesn't say how long it takes is never "quick". */
  minutes: number;
  level: number;
  noMeat: boolean;
  noEgg: boolean;
}
export const ANY: LibraryFilters = { query: '', course: '', cuisine: '', minutes: 0, level: 0, noMeat: false, noEgg: false };

/** Filters live in the address, so Back, a reload and a shared link keep them. */
export const readFilters = (p: URLSearchParams): LibraryFilters => ({
  query: p.get('q') ?? '',
  course: p.get('course') ?? '',
  cuisine: p.get('cuisine') ?? '',
  minutes: Number(p.get('minutes')) || 0,
  level: Number(p.get('level')) || 0,
  noMeat: p.has('nomeat'),
  noEgg: p.has('noegg'),
});
export function libraryHref(f: Partial<LibraryFilters>): string {
  const p = new URLSearchParams();
  if (f.query) p.set('q', f.query);
  if (f.course) p.set('course', f.course);
  if (f.cuisine) p.set('cuisine', f.cuisine);
  if (f.minutes) p.set('minutes', String(f.minutes));
  if (f.level) p.set('level', String(f.level));
  if (f.noMeat) p.set('nomeat', '');
  if (f.noEgg) p.set('noegg', '');
  const s = p.toString();
  return s ? `/discover?${s}` : '/discover';
}

const words = new WeakMap<LibraryRecipe, { title: string[]; foods: string[][]; place: string[] }>();
/** Worked out once per recipe: a search reads all of them at every letter. */
function wordsOf(r: LibraryRecipe) {
  let w = words.get(r);
  if (!w) {
    const foods = r.recipe.blocks.flatMap((b) => (b.type === 'ingredient_group' ? b.ingredients.map((i) => normalizeName(i.name)) : []));
    w = { title: normalizeName(r.recipe.title.replace(/[(),]/g, ' ')), foods, place: normalizeName(r.cuisine.join(' ')) };
    words.set(r, w);
  }
  return w;
}

/** What people call it → what the pages call it. */
const SAME: Record<string, string[]> = { curd: ['yogurt', 'yoghurt'], dahi: ['yogurt'], yoghurt: ['yogurt'], yogurt: ['yoghurt'], aubergine: ['eggplant'], brinjal: ['eggplant'], baingan: ['eggplant'], capsicum: ['bell pepper'], aloo: ['potato'], pyaz: ['onion'], coriander: ['cilantro'], dhania: ['cilantro', 'coriander'], prawn: ['shrimp'], maida: ['all purpose flour'], besan: ['chickpea flour', 'gram flour'], chana: ['chickpea'], rajma: ['kidney bean'], chawal: ['rice'], dal: ['lentil', 'dhal'], daal: ['dal', 'lentil'], palak: ['spinach'], gobi: ['cauliflower'], murgh: ['chicken'], anda: ['egg'], ladyfinger: ['okra'], bhindi: ['okra'], courgette: ['zucchini'], cornflour: ['cornstarch'], rocket: ['arugula'], chilli: ['chile', 'chili'], chili: ['chile', 'chilli'], pulao: ['pilaf'], jeera: ['cumin'] };

/** How well a recipe answers the words: 0 = not at all. The dish's name counts most, then where it is from, then what is in it. */
function scoreOf(r: LibraryRecipe, asked: string[][][], begun: boolean): number {
  const w = wordsOf(r);
  let score = 0;
  for (const ways of asked) {
    const hit = (list: string[]) => ways.some((p) => (begun && p.length === 1 ? list.some((x) => x.startsWith(p[0]!)) : containsPhrase(list, p)));
    if (hit(w.title)) score += 10;
    else if (hit(w.place)) score += 4;
    else if (w.foods.some(hit)) score += 1;
    else return 0;
  }
  return score + (asked.length === w.title.length && score === asked.length * 10 ? 5 : 0);
}

export function searchLibrary(library: LibraryRecipe[], f: LibraryFilters): LibraryRecipe[] {
  const asked = f.query.trim().split(/[\s,]+/).flatMap((w) => {
    const [word] = normalizeName(w);
    return !word || /^(?:and|with|the|a|of|recipe|dish)$/.test(word) ? [] : [[[word], ...(SAME[w.toLowerCase()] ?? SAME[word] ?? []).map(normalizeName)]];
  });
  const fits = library.filter((r) => {
    if (f.course && !r.course.includes(f.course)) return false;
    if (f.cuisine && !r.cuisine.includes(f.cuisine)) return false;
    if (f.level && r.level !== f.level) return false;
    if ((f.noMeat && !r.noMeat) || (f.noEgg && !r.noEgg)) return false;
    const { minutes } = totalMinutes(r.recipe);
    return !f.minutes || (minutes > 0 && minutes <= f.minutes);
  });
  if (!asked.length) return f.query.trim() ? [] : fits;
  const find = (begun: boolean) =>
    fits
      .map((r) => ({ r, score: scoreOf(r, asked, begun) }))
      .filter((x) => x.score)
      .sort((a, b) => b.score - a.score) // equal ones keep the library's own order
      .map((x) => x.r);
  const whole = find(false);
  return whole.length ? whole : find(true); // still typing: "pane" finds paneer, but "pea" never finds peach
}

/** Small steady shuffle: another order every day, the same one all day. */
function turn(id: string, day: number): number {
  let h = day * 2_654_435_761;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16_777_619);
  return h >>> 0;
}
export const today = (now = new Date()) => Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);

/** The order for browsing: changes daily, and every second place is a photo while they last, so it never opens on a wall of one kind. */
export function mixed(library: LibraryRecipe[], day: number): LibraryRecipe[] {
  const order = [...library].sort((a, b) => turn(a.recipe.id, day) - turn(b.recipe.id, day));
  const photos = order.filter((r) => r.recipe.photoUrl);
  const rest = order.filter((r) => !r.recipe.photoUrl);
  return order.map((_, i) => (i % 2 === 0 ? (photos.shift() ?? rest.shift()) : (rest.shift() ?? photos.shift()))!);
}
