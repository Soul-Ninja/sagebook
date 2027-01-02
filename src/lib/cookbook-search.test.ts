import { describe, expect, test } from 'vitest';
import { STARTERS } from '@/data/starters';
import { ingredientFromLine } from '@/lib/editor';
import type { LibraryRecipe } from '@/lib/library';
import type { Recipe } from '@/types/recipe';
import { askCookbook, cookbookQuestion } from './cookbook-search';

const recipe = (title: string, lines: string[], over: Partial<Recipe> = {}): Recipe => ({
  id: title,
  cookbookId: 'c',
  authorId: 'u',
  title,
  baseServings: 4,
  prepMinutes: 10,
  cookMinutes: 30,
  makeAheadHours: 0,
  holdsWell: false,
  source: { type: 'original' },
  blocks: [{ type: 'ingredient_group', id: 'g', name: 'Main', ingredients: lines.map((l) => ingredientFromLine(l)) }],
  canonicalIds: [],
  updatedAt: { seconds: 1, nanoseconds: 0 },
  ...over,
});
const biryani = recipe('Chicken biryani', ['500 g chicken', '2 cups basmati rice', '3 onions', '1 cup curd', '1 tsp salt']);
const friedRice = recipe('Fried rice', ['2 cups cooked rice', '2 eggs', '1 onion', '1 cup green peas'], { cookMinutes: 10 });
const soup = recipe('Onion soup', ['6 onions', '1 l chicken stock', '50 g cheese']);
const curry = recipe('Chicken curry', ['750 g chicken thighs', '2 onions', '1 cup cream', '2 tomatoes']);
const old = recipe('Old chicken rice', ['1 kg chicken', '1 cup rice', '1 onion'], { deleted: true });
const all = [soup, friedRice, curry, biryani, old];
const nothing = { id: 'new', ingredients: [] };
const ask = (text: string, recipes = all, current: Parameters<typeof askCookbook>[3] = nothing) => askCookbook(cookbookQuestion(text)!, recipes, [], current);
const titles = (text: string, recipes = all, current?: Parameters<typeof askCookbook>[3]) => ask(text, recipes, current).found.map((f) => f.recipe.title);

const LIBRARY = STARTERS.map((r): LibraryRecipe => ({ recipe: r, course: [], cuisine: [], level: 0, noMeat: false, noEgg: false }));

describe('cookbookQuestion', () => {
  test('reads the foods in a question, without amounts, filler or when', () => {
    const names = (t: string) => {
      const q = cookbookQuestion(t);
      return q?.kind === 'ingredients' ? q.names : q;
    };
    expect(names('What can I make with 500 g chicken, rice, and onions?')).toEqual(['chicken', 'rice', 'onions']);
    expect(names('what can i cook with some leftover rice and 2 eggs for dinner tonight')).toEqual(['rice', 'eggs']);
    expect(names('I have paneer & peas. What can I make?')).toEqual(['paneer', 'peas']);
    expect(names('Which of my recipes use coconut milk?')).toEqual(['coconut milk']);
    expect(names('what can I make with this?')).toBeNull();
  });

  test('finds by name, quick ones, and similar ones', () => {
    expect(cookbookQuestion('Find my dal recipes')).toEqual({ kind: 'find', asked: 'dal', quick: false });
    expect(cookbookQuestion('show me my quick chicken recipes')).toEqual({ kind: 'find', asked: 'chicken', quick: true });
    expect(cookbookQuestion('Do I have a recipe for butter chicken?')).toEqual({ kind: 'find', asked: 'butter chicken', quick: false });
    expect(cookbookQuestion('Do I have any biryani recipes?')).toEqual({ kind: 'find', asked: 'biryani', quick: false });
    expect(cookbookQuestion('Show me some paneer recipes')).toEqual({ kind: 'find', asked: 'paneer', quick: false });
    for (const t of ['Find similar recipes', 'Do I have anything similar?', 'anything like this in my cookbook?', 'similar recipes']) expect(cookbookQuestion(t)).toEqual({ kind: 'similar' });
  });

  test('leaves everything else to the Sage', () => {
    for (const t of [
      'Chicken fried rice for 2', 'Give me a recipe for dal', 'A quick dinner with paneer and peas', 'I only have one egg', 'What can I use instead of cream?', 'Make it for 5',
      'What can I make with chicken but without onion?', 'Make something similar', 'Do I have to soak the rice?', 'What do I do with the leftover oil if it smokes?', 'Can I find paneer here?', 'What is the capital of Japan?',
    ]) expect(cookbookQuestion(t), t).toBeNull();
  });
});

describe('askCookbook', () => {
  test('ranks by foods used, then fewest extras; skips deleted ones and dishes that share only an onion', () => {
    const r = ask('What can I make with 500 g chicken, rice, and onions?');
    expect(r.found.map((f) => [f.recipe.title, f.why])).toEqual([
      ['Chicken biryani', 'Uses all 3. Also needs curd'],
      ['Chicken curry', 'Uses chicken and onions. Also needs cream'],
      ['Fried rice', 'Uses rice and onions. Also needs eggs and green peas'],
    ]);
    expect(r.write).toBe('Write a recipe with 500 g chicken, rice, and onions.');
  });

  test('other names and plurals match; chicken stock is not chicken', () => {
    expect(titles('what can I make with yogurt?')).toEqual(['Chicken biryani']);
    expect(titles('what can I make with peas?')).toEqual(['Fried rice']);
    expect(titles('what can I make with chicken?', [soup])).toEqual([]);
    expect(titles('what can I make with onions?', [soup])).toEqual(['Onion soup']);
  });

  test('finds by title or ingredient, and by time', () => {
    expect(titles('find my chicken recipes')).toEqual(['Onion soup', 'Chicken curry', 'Chicken biryani']);
    expect(titles('do I have a recipe for biryanis?')).toEqual(['Chicken biryani']);
    expect(titles('show my quick recipes')).toEqual(['Fried rice']);
  });

  test('similar recipes share telling ingredients, and never include the recipe itself', () => {
    const now = { id: biryani.id, ingredients: [{ name: 'chicken' }, { name: 'rice' }, { name: 'onion' }, { name: 'salt' }] };
    expect(titles('find similar recipes', all, now)).toEqual(['Chicken curry', 'Fried rice']);
  });

  test('says so when nothing fits, and falls back to the library', () => {
    expect(ask('what can I make with cheese?', [soup], { id: soup.id, ingredients: [] }).text).toBe('Nothing with cheese in your recipes yet.');
    expect(ask('what can I make with tofu?')).toEqual({ text: 'Nothing with tofu in your recipes yet.', found: [], write: 'Write a recipe with tofu.' });
    const r = askCookbook(cookbookQuestion('what can I make with lentils?')!, [], LIBRARY, nothing);
    expect(r.text).toBe('From the recipe library, with lentils:');
    expect(r.found[0]!.recipe.title).toBe('Everyday Tadka Dal');
    const saved = { ...STARTERS.find((s) => s.title === 'Everyday Tadka Dal')!, id: 'mine' };
    const again = askCookbook({ kind: 'similar' }, [saved], LIBRARY, { id: 'mine', ingredients: [{ name: 'red lentils' }] });
    expect(again.found.map((f) => f.recipe.title)).not.toContain('Everyday Tadka Dal'); // it is this recipe
  });
});
