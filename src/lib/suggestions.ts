// The questions offered around the Sage's box. Every one leads to an answer: the library's (lib/ideas.ts), the cookbook's
// (lib/cookbook-search.ts) or a recipe. Pure, so the clock, the cook's recipes and their wishes come in from outside.
import type { Recipe } from '@/types/recipe';
import { dietOf, favourites, type Idea } from './ideas';
import { today } from './library';

const FOOD: Record<string, string> = { lentils: 'lentils', 'coconut-milk': 'coconut milk', yogurt: 'curd', potato: 'potatoes' };
/** What most kitchens have, for a cook we know nothing about yet; another one each day. */
const BASICS = ['potatoes and onions', 'leftover rice', 'eggs and tomatoes', 'chickpeas and spinach', 'bread and cheese', 'rice and lentils', 'pasta and tomatoes'];
const EGGLESS = BASICS.filter((b) => !b.includes('egg'));

const mealAt = (hour: number) =>
  hour >= 5 && hour < 11 ? 'What can I make for breakfast today?'
  : hour >= 11 && hour < 15 ? 'What should I cook for lunch?'
  : hour >= 15 && hour < 18 ? 'Suggest something quick for an evening snack'
  : hour >= 18 && hour < 22 ? 'Give me some ideas for dinner'
  : 'Something quick for a late snack';

/** What the library shelf on the Recipes page is about right now. */
export function mealNow(hour: number): { title: string; course: string } {
  if (hour >= 5 && hour < 11) return { title: 'For breakfast', course: 'breakfast' };
  if (hour >= 15 && hour < 18) return { title: 'For an evening snack', course: 'snack' };
  return { title: hour >= 11 && hour < 15 ? 'For lunch' : 'For dinner', course: 'main' };
}

/** Openers for an empty page: the meal it is time for, food the cook likes or asked about, the day, and a wish. */
export function openers({ now, recipes, about, asked }: { now: Date; recipes: Recipe[]; about: string; /** Foods the cook last asked about, newest first. */ asked: string[] }): string[] {
  const day = today(now);
  const diet = dietOf(about);
  const pick = <T,>(list: T[], shift = 0) => list[(day + shift) % list.length]!;
  const liked = favourites(recipes);
  const food = asked.length ? asked[day % asked.length]! : liked.length ? (FOOD[liked[day % Math.min(3, liked.length)]!] ?? liked[day % Math.min(3, liked.length)]!) : pick(diet?.noEgg || !diet ? EGGLESS : BASICS);
  const weekend = [0, 5, 6].includes(now.getDay());
  return [
    mealAt(now.getHours()),
    `What can I make with ${food}?`,
    weekend ? pick(['What should I cook for a birthday dinner?', 'Suggest something special for a family gathering', 'Help me plan a special dinner for guests']) : 'Suggest something that takes under 30 minutes',
    /\bmild|not? (?:very )?(?:hot|spicy)\b/i.test(about) ? 'Something sweet and easy' : pick(['I want something spicy today', 'Give me a high-protein dinner idea', 'Something sweet and easy']),
  ];
}

/** After ideas were shown: the ways to turn them that haven't been used yet. */
export const afterIdeas = ({ filters }: Idea): string[] => ['Show me others', !filters.minutes && 'Something quicker', !filters.noMeat && 'Without meat'].filter((s) => typeof s === 'string');

const HEAT = /\b(?:chil(?:l?i|l?ie|e)s?|jalape[nñ]os?|cayenne|hot sauce|curry powder|red pepper flakes?|black pepper)\b/i;
const SWEET = /\b(?:cakes?|cookies?|brownies?|pudding|dessert|ice cream|pie|fudge|halwa|kheer|muffins?|sugar)\b/i;

/** For a recipe that is there: what this one could need. */
export function changesFor({ title, ingredients, servings, steps, swap }: { title: string; ingredients: string[]; servings?: number; steps: number; /** An ingredient the built-in list can replace. */ swap?: string }): string[] {
  const sweet = SWEET.test(title);
  return [
    servings && servings >= 6 ? 'Make it for 2' : `Make it for ${servings && servings >= 4 ? 8 : 4}`,
    sweet ? 'Make it less sweet' : ingredients.some((l) => HEAT.test(l)) ? 'Make it less spicy' : 'Make it spicier',
    swap && `What can I use instead of ${swap}?`,
    steps > 6 || ingredients.length > 10 ? 'Make it easier to prepare' : 'What goes well with this?',
    'Find similar recipes',
  ].filter((s) => typeof s === 'string');
}
