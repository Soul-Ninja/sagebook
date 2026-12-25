// Which food sticker goes on a recipe's poster: something that is really in it, never a random dish.
import type { Recipe } from '@/types/recipe';

export type StickerName =
  | 'pot' | 'pan' | 'chilli' | 'garlic' | 'lemon' | 'tomato' | 'banana' | 'pancakes' | 'jar' | 'drumstick'
  | 'bowl' | 'carrot' | 'bread' | 'mushroom' | 'whisk' | 'egg' | 'core' | 'shaker';

// First match wins, so dishes come before the ingredients they contain.
const WORDS: [StickerName, RegExp][] = [
  ['pancakes', /\b(pancakes?|waffles?|crepes?|crêpes?|uttapam|dosas?)\b/i],
  ['banana', /\bbananas?\b/i],
  ['pan', /\b(shakshuka|omelett?es?|fried eggs?|frittata)\b/i],
  ['jar', /\b(oats?|overnight|jam|pickles?|achaar|granola|chutney)\b/i],
  ['drumstick', /\b(chicken|turkey|drumsticks?|wings)\b/i],
  ['bowl', /\b(da[a]?ls?|soup|stew|curry|masala|biryani|khichdi|pulao|ramen|noodles?|porridge|chilli con carne|rice|sambar|rasam)\b/i],
  ['bread', /\b(bread|toast|loaf|sandwich(es)?|naan|rotis?|chapatis?|parathas?|focaccia|buns?)\b/i],
  ['mushroom', /\bmushrooms?\b/i],
  ['carrot', /\bcarrots?\b/i],
  ['tomato', /\btomato(es)?\b/i],
  ['lemon', /\b(lemons?|limes?|oranges?)\b/i],
  ['pan', /\beggs?\b/i],
  ['chilli', /\b(chil(l)?i(es)?|chiles?|jalape[nñ]os?|(bell|red|green|sweet) peppers?)\b/i],
  ['garlic', /\b(garlic|onions?|shallots?)\b/i],
];

const match = (text: string) => WORDS.find(([, re]) => re.test(text))?.[0];

/** From the title, else from the ingredients in order; a plain pot when nothing is recognised. */
export function stickerFor(r: Pick<Recipe, 'title' | 'blocks'>): StickerName {
  const fromTitle = match(r.title);
  if (fromTitle) return fromTitle;
  for (const b of r.blocks) {
    if (b.type !== 'ingredient_group') continue;
    for (const i of b.ingredients) {
      const hit = match(i.name);
      if (hit) return hit;
    }
  }
  return 'pot';
}
