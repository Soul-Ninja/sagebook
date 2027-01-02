// Starter recipes: original recipes written for Sagebook, shown in the home feed so a new cook has
// something to scroll, open, scale and save. Read-only until saved into the cook's own cookbook.
import { ingredientFromLine } from '@/lib/editor';
import type { Block, Ingredient, Recipe } from '@/types/recipe';

/** The poster's ground colour. Lettering and sticker colours follow from it (index.css, .poster). */
export type Cloth = 'sun' | 'ink' | 'ivory' | 'bone';
export const CLOTHS: Cloth[] = ['sun', 'ink', 'ivory', 'bone'];

export const STARTER_PREFIX = 'starter-';
export const STARTER_AUTHOR = 'sagebook';

interface StarterSpec {
  slug: string;
  title: string;
  riddle?: string;
  cloth: Cloth;
  serves: number;
  prep: number;
  cook: number;
  makeAhead?: number;
  holdsWell?: boolean;
  ingredients: string[];
  /** [text, timer minutes?] */
  steps: [string, number?][];
  tip?: string;
}

const SPECS: StarterSpec[] = [
  {
    slug: 'tadka-dal',
    title: 'Everyday Tadka Dal',
    riddle: 'Stir it slow and let it bubble,\nhot ghee and cumin end the trouble.',
    cloth: 'sun',
    serves: 4,
    prep: 10,
    cook: 30,
    holdsWell: true,
    makeAhead: 24,
    ingredients: ['1 cup red lentils', '4 cups water', '1 tsp turmeric', '1 tsp salt', '2 tbsp ghee', '1 tsp cumin seeds', '4 cloves garlic, sliced', '1 green chilli, split', '1 tomato, chopped', '1 handful coriander leaves'],
    steps: [
      ['Rinse the red lentils until the water runs clear.'],
      ['Simmer the lentils with the water, turmeric and salt until soft and creamy, stirring now and then.', 20],
      ['Add the tomato and cook until it breaks down.', 5],
      ['Heat the ghee in a small pan. Add the cumin seeds, garlic and green chilli and fry until the garlic turns golden.'],
      ['Pour the hot ghee over the dal, scatter the coriander leaves and serve with rice or flatbread.'],
    ],
    tip: 'Taste before serving: a squeeze of lemon wakes it up if it tastes flat.',
  },
  {
    slug: 'buttermilk-pancakes',
    title: 'Saturday Buttermilk Pancakes',
    riddle: 'Wait for bubbles, then you flip,\na golden stack for every trip.',
    cloth: 'ink',
    serves: 4,
    prep: 10,
    cook: 20,
    ingredients: ['2 cups flour', '2 tbsp sugar', '2 tsp baking powder', '1/2 tsp baking soda', '1/2 tsp salt', '2 cups buttermilk', '2 eggs', '3 tbsp butter, melted', '1 cup blueberries'],
    steps: [
      ['Whisk the flour, sugar, baking powder, baking soda and salt in a large bowl.'],
      ['Whisk the buttermilk, eggs and melted butter in a jug, then pour into the dry ingredients and stir until just combined. Lumps are fine.'],
      ['Rest the batter while the pan heats.', 5],
      ['Cook ladlefuls on a lightly buttered pan over medium heat, dotting each with blueberries. Flip when bubbles cover the top.'],
    ],
  },
  {
    slug: 'lemon-herb-chicken',
    title: 'Lemon & Herb Traybake Chicken',
    riddle: 'One tray, one oven, nothing more,\nthe lemon does the rest for sure.',
    cloth: 'ivory',
    serves: 4,
    prep: 15,
    cook: 45,
    ingredients: ['8 chicken thighs, bone-in', '750 g small potatoes, halved', '1 lemon, sliced', '6 cloves garlic, unpeeled', '3 tbsp olive oil', '1 tbsp dried oregano', '1 tsp salt', '1/2 tsp black pepper', '4 sprigs thyme'],
    steps: [
      ['Heat the oven to 220°C (425°F).'],
      ['Toss the potatoes, lemon slices and garlic with half the olive oil on a large tray.'],
      ['Rub the chicken thighs with the rest of the olive oil, the oregano, salt and black pepper, and sit them skin-up on the potatoes. Tuck in the thyme.'],
      ['Roast until the skin is crisp and the potatoes are golden.', 45],
      ['Squeeze the roasted garlic out of its skins over everything before serving.'],
    ],
  },
  {
    slug: 'tomato-basil-pasta',
    title: 'Fifteen-Minute Tomato Basil Pasta',
    riddle: 'While the water finds its boil,\ngarlic sings in golden oil.',
    cloth: 'bone',
    serves: 2,
    prep: 5,
    cook: 15,
    ingredients: ['200 g spaghetti', '3 tbsp olive oil', '3 cloves garlic, sliced', '1/4 tsp chilli flakes', '400 g cherry tomatoes, halved', '1/2 tsp salt', '1 handful basil leaves', '30 g parmesan, grated'],
    steps: [
      ['Cook the spaghetti in well-salted boiling water.', 10],
      ['Meanwhile, warm the olive oil with the garlic and chilli flakes over low heat until the garlic just turns golden.'],
      ['Add the cherry tomatoes and salt and cook until they slump into a sauce.', 6],
      ['Toss the drained spaghetti through the sauce with a splash of pasta water, then the basil leaves. Finish with the parmesan.'],
    ],
  },
  {
    slug: 'chana-masala',
    title: 'Weeknight Chana Masala',
    riddle: 'Onions brown and spices bloom,\nchickpeas warm the whole room.',
    cloth: 'sun',
    serves: 4,
    prep: 10,
    cook: 30,
    holdsWell: true,
    makeAhead: 48,
    ingredients: ['2 tbsp oil', '1 onion, finely chopped', '1 tbsp ginger, grated', '4 cloves garlic, grated', '2 tsp garam masala', '1 tsp ground cumin', '1 tsp chilli powder', '400 g chopped tomatoes', '2 cans chickpeas, drained', '1 tsp salt', '1/2 cup water', '1 handful coriander leaves'],
    steps: [
      ['Fry the onion in the oil until deep golden.', 10],
      ['Add the ginger and garlic and cook for a minute, then stir in the garam masala, cumin and chilli powder.'],
      ['Add the chopped tomatoes and cook until the oil separates at the edges.', 8],
      ['Add the chickpeas, salt and water and simmer, crushing a few chickpeas to thicken the sauce.', 10],
      ['Scatter the coriander leaves and serve with rice or warm bread.'],
    ],
    tip: 'Even better the next day: the spices settle overnight.',
  },
  {
    slug: 'banana-bread',
    title: 'Brown-Butter Banana Bread',
    riddle: 'Spotted bananas, never waste,\nbrown the butter, deepen taste.',
    cloth: 'ink',
    serves: 10,
    prep: 15,
    cook: 60,
    holdsWell: true,
    makeAhead: 48,
    ingredients: ['115 g butter', '3 ripe bananas, mashed', '150 g brown sugar', '2 eggs', '1 tsp vanilla extract', '250 g flour', '1 tsp baking soda', '1/2 tsp salt', '1 tsp ground cinnamon', '60 g walnuts, chopped'],
    steps: [
      ['Heat the oven to 175°C (350°F) and line a loaf tin.'],
      ['Melt the butter and keep cooking until it smells nutty and turns brown. Let it cool a little.', 5],
      ['Whisk the brown butter with the bananas, brown sugar, eggs and vanilla extract.'],
      ['Fold in the flour, baking soda, salt and cinnamon until no dry flour remains, then the walnuts.'],
      ['Bake until a skewer comes out clean.', 60],
    ],
  },
  {
    slug: 'green-shakshuka',
    title: 'Green Shakshuka',
    riddle: 'Greens go soft and eggs go in,\nbread to dip makes everyone grin.',
    cloth: 'ivory',
    serves: 2,
    prep: 10,
    cook: 20,
    ingredients: ['2 tbsp olive oil', '1 leek, sliced', '2 cloves garlic, sliced', '1 tsp ground cumin', '200 g spinach', '1 cup frozen peas', '1/2 tsp salt', '4 eggs', '50 g feta, crumbled', '1 handful dill'],
    steps: [
      ['Soften the leek in the olive oil in a wide pan.', 6],
      ['Add the garlic and cumin, then the spinach and frozen peas, and cook until the spinach wilts. Season with the salt.'],
      ['Make four hollows and crack in the eggs. Cover and cook until the whites set.', 6],
      ['Top with the feta and dill and serve with bread.'],
    ],
  },
  {
    slug: 'overnight-oats',
    title: 'Make-Ahead Overnight Oats',
    riddle: 'Stir tonight and close the lid,\nbreakfast waits for every kid.',
    cloth: 'ink',
    serves: 2,
    prep: 5,
    cook: 0,
    makeAhead: 12,
    holdsWell: true,
    ingredients: ['1 cup rolled oats', '1 cup milk', '1/2 cup yogurt', '1 tbsp chia seeds', '1 tbsp honey', '1 pinch salt', '1 cup berries'],
    steps: [
      ['Stir the rolled oats, milk, yogurt, chia seeds, honey and salt together in a jar.'],
      ['Cover and chill overnight.'],
      ['Loosen with a splash of milk in the morning and top with the berries.'],
    ],
  },
];

/** An ingredient from a written line, with an id that stays the same. */
export function toIngredient(line: string, id: string): Ingredient {
  const { line: _line, modeTouched: _touched, ...ing } = ingredientFromLine(line);
  return { ...ing, id };
}

function build(s: StarterSpec): Recipe {
  const id = STARTER_PREFIX + s.slug;
  const ingredients = s.ingredients.map((line, i) => toIngredient(line, `${id}-i${i}`));
  const blocks: Block[] = [
    { type: 'ingredient_group', id: `${id}-g`, name: 'Ingredients', ingredients },
    ...s.steps.map(([text, minutes], i): Block => ({ type: 'step', id: `${id}-s${i}`, text, ...(minutes && { timerSeconds: minutes * 60 }) })),
    ...(s.tip ? [{ type: 'taste_tip' as const, id: `${id}-t`, text: s.tip }] : []),
  ];
  return {
    id,
    cookbookId: '',
    authorId: STARTER_AUTHOR,
    title: s.title,
    ...(s.riddle && { riddle: s.riddle }),
    baseServings: s.serves,
    prepMinutes: s.prep,
    cookMinutes: s.cook,
    makeAheadHours: s.makeAhead ?? 0,
    holdsWell: s.holdsWell ?? false,
    source: { type: 'original' },
    blocks,
    canonicalIds: [...new Set(ingredients.flatMap((i) => (i.canonicalId ? [i.canonicalId] : [])))],
    updatedAt: { seconds: 0, nanoseconds: 0 },
  };
}

export const STARTERS: Recipe[] = SPECS.map(build);
const CLOTH_OF = new Map(SPECS.map((s) => [STARTER_PREFIX + s.slug, s.cloth]));

export const starterById = (id: string) => STARTERS.find((r) => r.id === id) ?? null;
export const isStarter = (id: string) => id.startsWith(STARTER_PREFIX);

/**
 * The poster colour for a recipe without a photo: fixed for starters (and for a saved copy, which keeps
 * the starter's title), from a hash of the id otherwise.
 */
export function clothFor(r: Pick<Recipe, 'id' | 'title'>): Cloth {
  const fixed = CLOTH_OF.get(r.id) ?? CLOTH_OF.get(STARTERS.find((s) => s.title === r.title)?.id ?? '');
  if (fixed) return fixed;
  let h = 0;
  for (const ch of r.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CLOTHS[h % CLOTHS.length]!;
}

/** Cloths for a feed in order: each recipe's own, moved to the next cloth when it would repeat its neighbour's. */
export function feedCloths(recipes: Pick<Recipe, 'id' | 'title'>[]): Cloth[] {
  const out: Cloth[] = [];
  for (const r of recipes) {
    let c = clothFor(r);
    if (c === out.at(-1)) c = CLOTHS[(CLOTHS.indexOf(c) + 1) % CLOTHS.length]!;
    out.push(c);
  }
  return out;
}

/** A copy of a starter for the cook's own cookbook: new id, their authorship, every block id fresh. */
export function starterCopy(r: Recipe, id: string, authorId: string, cookbookId: string): Omit<Recipe, 'updatedAt'> {
  const fresh = new Map<string, string>();
  const idOf = (old: string) => fresh.get(old) ?? (fresh.set(old, crypto.randomUUID()), fresh.get(old)!);
  const blocks = r.blocks.map((b): Block => {
    if (b.type === 'ingredient_group') return { ...b, id: idOf(b.id), ingredients: b.ingredients.map((i) => ({ ...i, id: idOf(i.id) })) };
    if (b.type === 'step') return { ...b, id: idOf(b.id), ...(b.ingredientIds && { ingredientIds: b.ingredientIds.map(idOf) }) };
    return { ...b, id: idOf(b.id) };
  });
  const { updatedAt: _u, ...rest } = r;
  return { ...rest, id, authorId, cookbookId, blocks };
}
