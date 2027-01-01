import { describe, expect, test } from 'vitest';
import type { Recipe } from '@/types/recipe';
import { emptyKind, NO_FILTERS, totalMinutes, visibleRecipes } from './home';

const recipe = (id: string, over: Partial<Recipe> = {}): Recipe => ({
  id,
  cookbookId: 'cb1',
  authorId: 'u',
  title: id,
  baseServings: 4,
  prepMinutes: 10,
  cookMinutes: 10,
  makeAheadHours: 0,
  holdsWell: false,
  source: { type: 'original' },
  blocks: [],
  canonicalIds: [],
  updatedAt: { seconds: 1, nanoseconds: 0 },
  ...over,
});

const dal = recipe('Dal', {
  blocks: [{ type: 'ingredient_group', id: 'g', name: 'Main', ingredients: [{ id: 'i', qty: 1, unit: 'cup', name: 'toor dal', scaleMode: 'linear' }] }],
  updatedAt: { seconds: 5, nanoseconds: 0 },
});
const cake = recipe('Chocolate cake', { cookbookId: 'cb2', cookMinutes: 45, holdsWell: true, updatedAt: { seconds: 9, nanoseconds: 0 } });
const gone = recipe('Old soup', { deleted: true });
const all = [dal, cake, gone];

describe('visibleRecipes', () => {
  test('hides tombstones and sorts recently edited first', () => {
    expect(visibleRecipes(all, NO_FILTERS).map((r) => r.title)).toEqual(['Chocolate cake', 'Dal']);
  });

  test('search matches title and ingredient names, every word, case-insensitive', () => {
    expect(visibleRecipes(all, { ...NO_FILTERS, query: 'TOOR' }).map((r) => r.id)).toEqual(['Dal']);
    expect(visibleRecipes(all, { ...NO_FILTERS, query: 'chocolate cake' }).map((r) => r.id)).toEqual(['Chocolate cake']);
    expect(visibleRecipes(all, { ...NO_FILTERS, query: 'chocolate dal' })).toEqual([]);
    expect(visibleRecipes(all, { ...NO_FILTERS, query: 'soup' })).toEqual([]); // deleted
  });

  test('cookbook scope, quick and make-ahead filters', () => {
    expect(visibleRecipes(all, { ...NO_FILTERS, cookbookId: 'cb2' }).map((r) => r.id)).toEqual(['Chocolate cake']);
    expect(visibleRecipes(all, { ...NO_FILTERS, quick: true }).map((r) => r.id)).toEqual(['Dal']); // 20 min ≤ 30
    expect(visibleRecipes(all, { ...NO_FILTERS, makeAhead: true }).map((r) => r.id)).toEqual(['Chocolate cake']);
  });
});

describe('emptyKind', () => {
  test('never: no live recipes at all (deleted ones don\'t count)', () => {
    expect(emptyKind([gone], NO_FILTERS)).toBe('never');
  });

  test('scope: this cookbook is empty but others are not', () => {
    expect(emptyKind(all, { ...NO_FILTERS, cookbookId: 'cb3' })).toBe('scope');
  });

  test('filtered: a search or filter hid everything (no create CTA)', () => {
    expect(emptyKind(all, { ...NO_FILTERS, query: 'paneer' })).toBe('filtered');
    expect(emptyKind(all, { ...NO_FILTERS, cookbookId: 'cb3', query: 'x' })).toBe('filtered');
  });
});

test('totalMinutes adds up the steps when no time is stated; unknown is not quick', () => {
  const step = (text: string) => ({ type: 'step' as const, id: text, text });
  const none = { prepMinutes: 0, cookMinutes: 0 };
  const chai = recipe('Chai', { ...none, blocks: [step('Boil 3 min'), step('Boil 4 min')] });
  const plain = recipe('Salad', { ...none, blocks: [step('Toss.')] });
  expect(totalMinutes(chai)).toEqual({ minutes: 7, about: true });
  expect(totalMinutes(plain).minutes).toBe(0);
  expect(totalMinutes(recipe('Dal', { prepMinutes: 5, cookMinutes: 20 }))).toEqual({ minutes: 25, about: false });
  expect(visibleRecipes([chai, plain], { ...NO_FILTERS, quick: true })).toEqual([chai]);
});

test('recipes in the order the cook chose; no known time goes last', () => {
  const at = (title: string, seconds: number, cookMinutes: number) => recipe(title, { updatedAt: { seconds, nanoseconds: 0 } as Recipe['updatedAt'], prepMinutes: 0, cookMinutes });
  const all = [at('Chai', 1, 5), at('Aloo', 3, 0), at('Biryani', 2, 90)];
  const order = (by?: Parameters<typeof visibleRecipes>[2]) => visibleRecipes(all, NO_FILTERS, by).map((r) => r.title);
  expect(order()).toEqual(['Aloo', 'Biryani', 'Chai']);
  expect(order('az')).toEqual(['Aloo', 'Biryani', 'Chai']);
  expect(order('quickest')).toEqual(['Chai', 'Biryani', 'Aloo']);
});
