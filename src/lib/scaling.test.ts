import { describe, expect, test } from 'vitest';
import type { Recipe } from '@/types/recipe';
import { clampServings, factorText, recipeTasteTags, scaleRecipe } from './scaling';

const recipe: Recipe = {
  id: 'r',
  cookbookId: 'c',
  authorId: 'u',
  title: 'Dal',
  baseServings: 4,
  prepMinutes: 0,
  cookMinutes: 0,
  makeAheadHours: 0,
  holdsWell: false,
  source: { type: 'original' },
  canonicalIds: [],
  updatedAt: { seconds: 0, nanoseconds: 0 },
  blocks: [
    {
      type: 'ingredient_group',
      id: 'g',
      name: 'Main',
      ingredients: [
        { id: 'dal', qty: 1, unit: 'cup', name: 'toor dal', scaleMode: 'linear' },
        { id: 'salt', qty: 1, unit: 'tsp', name: 'salt', scaleMode: 'dampened' },
        { id: 'egg', qty: 1, unit: null, name: 'eggs', scaleMode: 'discrete' },
        { id: 'chili', qty: 2, unit: null, name: 'green chilies', scaleMode: 'discrete', tasteTags: ['heat'] },
        { id: 'hing', qty: null, unit: null, name: 'hing', scaleMode: 'dampened' },
      ],
    },
    { type: 'step', id: 's', text: 'Cook' },
  ],
};

describe('scaleRecipe', () => {
  test('at the base size nothing changes', () => {
    const { factor, byId } = scaleRecipe(recipe, 4, {});
    expect(factor).toBe(1);
    expect([...byId.values()].every((r) => !r.changed)).toBe(true);
  });

  test('scales each mode and formats for display', () => {
    const { factor, byId } = scaleRecipe(recipe, 10, {});
    expect(factorText(factor)).toBe('×2.5');
    expect(byId.get('dal')!.amount).toBe('2½ cups');
    expect(byId.get('salt')!.amount).toBe('1¾ tsp'); // gentle: 1 + 2(1 − 2.5^−0.5) ≈ 1.73, well under 2.5
    expect(byId.get('hing')!.amount).toBe('to taste');
    expect(byId.get('hing')!.changed).toBe(false);
  });

  test('whole-unit rounding says what it rounded from, only when it matters', () => {
    const { byId } = scaleRecipe(recipe, 10, {});
    expect(byId.get('egg')).toMatchObject({ amount: '3', roundedFrom: '2½' });
    expect(scaleRecipe(recipe, 8, {}).byId.get('egg')!.roundedFrom).toBeUndefined(); // exactly 2
  });

  test('taste multipliers apply only to tagged ingredients', () => {
    const { byId } = scaleRecipe(recipe, 4, { heat: 1.5 });
    expect(byId.get('chili')!.amount).toBe('3');
    expect(byId.get('dal')!.amount).toBe('1 cup');
  });

  test('flags non-linear amounts for the legend', () => {
    expect(scaleRecipe(recipe, 8, {}).hasNonLinear).toBe(true);
  });
});

test('only taste tags used in the recipe get sliders', () => {
  expect(recipeTasteTags(recipe)).toEqual(['heat']);
});

test('servings stay whole and within 1–200', () => {
  expect([clampServings(0), clampServings(2.6), clampServings(999)]).toEqual([1, 3, 200]);
});
