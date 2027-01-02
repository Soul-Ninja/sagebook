// "What should I cook for dinner?": open questions, answered from the recipe library on the device, without AI.
import { lookupCanonical } from '@/engine/canonical';
import { allIngredients } from '@/lib/scaling';
import { ANY, LEVELS, searchLibrary, type LibraryFilters, type LibraryRecipe } from '@/lib/library';
import type { Recipe } from '@/types/recipe';

export interface Idea {
  /** Any of these courses; none = a meal. */
  course: string[];
  filters: Partial<LibraryFilters>;
  spicy?: true;
  protein?: true;
  /** For guests or a feast: written for at least six. */
  many?: true;
  /** In the cook's words, for the answer: "dinner", "a birthday". */
  words: string;
}

const MEAL = ['main', 'soup'];
const PLACE = /\b(?:indian|italian|chinese|japanese|korean|thai|french|greek|mexican|african|american|british|european|caribbean)\b/;
const PLACES: Record<string, string> = { mexican: 'Mexican & Tex-Mex', british: 'British & Irish', caribbean: 'Caribbean & Latin American' };
/** Every word that may stand in an open question, and what it asks for. A word that isn't here ("healthy", "without") sends the question to the Sage. */
const WORDS: [RegExp, ((i: Idea) => void) | null][] = [
  [/^(?:breakfast|brunch|nashta|nashte|naashta)$/, (i) => i.course.push('breakfast')],
  [/^(?:lunch|dopahar)$/, (i) => i.course.push('main', 'soup', 'salad')],
  [/^(?:dinner|supper|raat)$/, (i) => i.course.push(...MEAL)],
  [/^(?:snacks?|starters?|appeti[sz]ers?|bite|nibbles?|shaam)$/, (i) => i.course.push('snack')],
  [/^(?:desserts?|sweets?|treat|meetha|mithai|bake|baking)$/, (i) => i.course.push('dessert')],
  [/^(?:cakes?)$/, (i) => { i.course.push('dessert'); i.filters.query = 'cake'; }],
  [/^(?:drinks?)$/, (i) => i.course.push('drink')],
  [/^(?:soups?|stews?)$/, (i) => i.course.push('soup')],
  [/^(?:salads?)$/, (i) => i.course.push('salad')],
  [/^(?:breads?)$/, (i) => i.course.push('bread')],
  [/^(?:sides?)$/, (i) => i.course.push('side')],
  [/^(?:quick|quickly|fast|jaldi|busy|weeknight)$/, (i) => (i.filters.minutes ||= 30)],
  [/^(?:easy|easily|simple)$/, (i) => (i.filters.level = 1)],
  [/^(?:spicy|teekha|tikha|chatpata)$/, (i) => (i.spicy = true)],
  [/^(?:protein)$/, (i) => (i.protein = true)],
  [/^(?:vegetarian|veggie|veg|meatless)$/, (i) => (i.filters.noMeat = true)],
  [/^(?:eggless)$/, (i) => (i.filters.noEgg = true)],
  [/^(?:guests?|family|gathering|party|friends|crowd|occasion|festive|festival|celebration|celebrate|birthday|anniversary|mehmaan|special)$/, (i) => (i.many = true)],
  [/^(?:what|which|should|shall|can|could|do|i|we|me|my|us|to|cook|make|making|prepare|eat|have|suggest|suggestions?|recommend|give|show|tell|find|get|want|need|would|like|help|plan|some|something|anything|a|an|the|few|good|nice|new|tasty|delicious|great|for|on|at|in|of|and|that|is|idea|ideas|recipes?|dish|dishes|meals?|food|today|tonight|tomorrow|now|evening|morning|afternoon|night|weekend|late|high|please|your|you|time|takes?|under|less|than|within|doesnt|dont|more|minutes?|mins?|half|hour|kya|kuch|banau|banaun|banaye|banaoon|banana|batao|ke|liye|mein|me|aaj|kal|khana|khane|ka|ki|ko|chahiye|accha|acha)$/, null],
];

/** An open question the library can answer; null for anything it can't judge, which goes to the Sage. */
export function ideaAsked(message: string): Idea | null {
  const text = message.trim().toLowerCase().replace(/['’]/g, '').replace(/[?.!,]+/g, ' ').replace(/-/g, ' ').replace(/\bthis (?=evening|morning|afternoon|weekend)/g, '').trim();
  if (!text || text.length > 120 || text.includes('\n')) return null;
  if (/\bmy (?!family|friends|guests|birthday)/.test(text)) return null; // the cook's own recipes: cookbook-search.ts
  const idea: Idea = { course: [], filters: {}, words: '' };
  let asks = false;
  for (const w of text.split(/\s+/)) {
    if (/^\d{1,3}$/.test(w)) {
      if (!/\b(?:min|minutes?|mins)\b/.test(text)) return null; // "dinner for 2": the Sage writes it to size
      idea.filters.minutes = Number(w);
      continue;
    }
    if (PLACE.test(w)) continue;
    const known = WORDS.find(([re]) => re.test(w));
    if (!known) return null;
    if (known[1]) {
      known[1](idea);
      asks = true;
    }
  }
  if (/\bhalf (?:an )?hour\b/.test(text)) idea.filters.minutes = 30;
  const place = text.match(PLACE)?.[0];
  if (place) idea.filters.cuisine = PLACES[place] ?? place[0]!.toUpperCase() + place.slice(1);
  if (/\bbirthday\b/.test(text) && !idea.course.length) idea.filters.query = 'cake';
  // A plain order for one dish ("make a cake") is for the Sage; an open question or "something" is for the library.
  const open = /\b(?:what|which|suggest\w*|recommend|ideas?|something|anything|show|find|give|plan|kya|kuch|batao)\b/.test(text);
  if (!open || !(asks || place || idea.filters.minutes || /\b(?:cook|make|eat|banau\w*|banaye)\b/.test(text))) return null;
  const meal = text.match(/\b(?:breakfast|brunch|lunch|dinner|supper|birthday|anniversary|party|guests|family|snack|dessert|festive|celebration)\b/g);
  idea.words = meal ? [...new Set(meal)].join(' ') : '';
  return idea;
}

/** "Show me others", "something quicker", "no meat": about the ideas just shown. */
export function sameIdea(message: string, last: Idea): Idea | null {
  const t = message.trim().toLowerCase().replace(/[?.!]+$/, '');
  if (/^(?:show me |give me |any |some )?(?:others?|more|other ones|more ideas|other ideas|something else|aur|aur batao|kuch aur)$/.test(t)) return last;
  if (/^(?:something |anything )?(?:quick|quicker|faster)$/.test(t)) return { ...last, filters: { ...last.filters, minutes: 30 } };
  if (/^(?:something |anything )?(?:without meat|no meat|vegetarian|veg)$/.test(t)) return { ...last, filters: { ...last.filters, noMeat: true } };
  return null;
}

/** What "About your cooking" in Settings asks for, when the library can check all of it; null when it can't ("allergic to peanuts"). */
export function dietOf(about: string): Partial<LibraryFilters> | null {
  const diet: Partial<LibraryFilters> = {};
  for (const wish of about.toLowerCase().split(/[,.;\n]+/).map((w) => w.trim()).filter(Boolean)) {
    if (/^(?:i am |i'm |pure |we are )?(?:a )?(?:vegetarian|veg|no meat|no meat or fish)$/.test(wish)) diet.noMeat = true;
    else if (/^(?:eggless|no eggs?)$/.test(wish)) diet.noEgg = true;
    else if (!/^(?:less oil|mild|very spicy|spicy)$/.test(wish)) return null; // a taste, not a rule
  }
  return diet;
}

const HOT = /\b(?:chil(?:l?i|l?ie|e)s?|jalape[nñ]os?|cayenne|habaneros?|serranos?|hot sauce|sriracha|tabasco|gochujang|harissa|curry powder|curry paste|red pepper flakes?)\b/i;
const PROTEIN = /\b(?:chicken|turkey|beef|pork|lamb|fish|salmon|tuna|cod|shrimps?|prawns?|eggs?|lentils?|dh?al|chickpeas?|beans?|tofu|paneer|tempeh|quinoa)\b/i;
const foodNames = (r: LibraryRecipe) => allIngredients(r.recipe).map((i) => i.name).filter((f) => !/\b(?:broth|stock|bouillon|cubes?|gravy|noodles)\b/.test(f)); // a flavour, not the food

/** Dictionary foods that say something about a cook's taste; onions and salt are in everything. */
const TELLING = new Set(['paneer', 'chicken', 'lentils', 'rice', 'potato', 'coconut-milk', 'cheese', 'yogurt', 'cream']);
/** Those foods in the cook's own recipes, most used first. */
export function favourites(recipes: Recipe[]): string[] {
  const uses = new Map<string, number>();
  for (const r of recipes) {
    if (r.deleted) continue;
    for (const id of new Set(r.canonicalIds)) if (TELLING.has(id)) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  return [...uses].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/** The recipes for an open question, closest to what the cook already saves first. `seen` = shown before in this talk. */
export function findIdeas(library: LibraryRecipe[], idea: Idea, own: Recipe[], seen: ReadonlySet<string> = new Set()): { recipe: Recipe; why: string }[] {
  const liked = new Set(favourites(own));
  const titles = new Set(own.filter((r) => !r.deleted).map((r) => r.title));
  const course = idea.course.length || idea.filters.query ? idea.course : MEAL;
  const fits = searchLibrary(library, { ...ANY, ...idea.filters }).filter(
    (r) =>
      !seen.has(r.recipe.id) &&
      !titles.has(r.recipe.title) &&
      (!course.length || course.some((c) => r.course.includes(c))) &&
      (!idea.many || r.recipe.baseServings >= 6 || Boolean(idea.filters.query)) &&
      (!idea.spicy || foodNames(r).some((f) => HOT.test(f))) &&
      (!idea.protein || foodNames(r).some((f) => PROTEIN.test(f))),
  );
  const near = (r: LibraryRecipe) => (liked.size ? Math.min(2, foodNames(r).filter((f) => liked.has(lookupCanonical(f)?.id ?? '')).length) : 0);
  return fits
    .slice(0, 150) // the library's order already changes every day
    .map((r) => ({ r, near: near(r) }))
    .sort((a, b) => b.near - a.near)
    .map(({ r }) => ({ recipe: r.recipe, why: whyOf(r, idea) }));
}

function whyOf(r: LibraryRecipe, idea: Idea): string {
  const hot = idea.spicy && foodNames(r).find((f) => HOT.test(f));
  const strong = idea.protein && foodNames(r).find((f) => PROTEIN.test(f));
  return [r.cuisine[0], r.level ? LEVELS[r.level] : '', hot && `with ${hot}`, strong && `with ${strong}`].filter(Boolean).join(' · ');
}

export function ideaText({ filters: { minutes } }: Idea, n: number, hinglish: boolean): string {
  if (!n) return hinglish ? 'Library mein iske liye aur kuch nahi mila.' : 'The recipe library has nothing more for that.';
  return hinglish ? `Ye try karo${minutes ? `, ${minutes} minute ke andar` : ''}:` : `Some ideas from the recipe library${minutes ? `, in ${minutes} minutes or less` : ''}:`;
}

/** What to ask the Sage for when none of them appeals. */
export function ideaToWrite({ filters, course, spicy, protein, words }: Idea): string {
  const dish = words || (course[0] && (course[0] === 'main' ? 'dinner' : course[0])) || 'dinner';
  return `Write a recipe for ${[filters.minutes && filters.minutes <= 30 && 'quick', filters.level === 1 && 'easy', spicy && 'spicy', protein && 'high-protein', filters.noMeat && 'vegetarian', filters.noEgg && 'eggless', filters.cuisine].filter(Boolean).join(', ')} ${dish}.`.replace(/\s+/g, ' ');
}
