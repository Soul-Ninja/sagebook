import { describe, expect, test } from 'vitest';
import type { Block } from '@/types/recipe';
import { ingredientThreads } from './threads';

const ing = (id: string, name: string) => ({ id, name, qty: 1, unit: null, scaleMode: 'linear' as const });
const blocks: Block[] = [
  { type: 'ingredient_group', id: 'g', name: 'Ingredients', ingredients: [ing('l', 'red lentils, rinsed'), ing('g', 'garlic cloves'), ing('t', 'turmeric'), ing('s', 'salt')] },
  { type: 'step', id: 's1', text: 'Boil the lentils with water.' },
  { type: 'note', id: 'n', text: 'Use garlic generously.' },
  { type: 'step', id: 's2', text: 'Fry the garlic clove slices in ghee.', ingredientIds: ['t'] },
  { type: 'step', id: 's3', text: 'Pour the tadka over and serve.', ingredientIds: ['g'] },
];

describe('ingredientThreads', () => {
  const threads = ingredientThreads({ blocks });

  test('matches by name in the step text, including plurals and the last word', () => {
    expect(threads.get('l')).toEqual([{ id: 's1', number: 1 }]);
  });

  test('combines editor links with text mentions, numbered by step only', () => {
    expect(threads.get('g')).toEqual([{ id: 's2', number: 2 }, { id: 's3', number: 3 }]);
    expect(threads.get('t')).toEqual([{ id: 's2', number: 2 }]);
  });

  test('matches a dictionary name for the same ingredient', () => {
    const t = ingredientThreads({ blocks: [blocks[0]!, { type: 'step', id: 'x', text: 'Fry the garlic until golden.' }] });
    expect(t.get('g')).toEqual([{ id: 'x', number: 1 }]);
  });

  test('an ingredient no step uses gets no thread', () => {
    expect(threads.get('s')).toEqual([]);
  });

  test("doesn't match inside other words", () => {
    const t = ingredientThreads({ blocks: [blocks[0]!, { type: 'step', id: 'x', text: 'Season with salted butter.' }] });
    expect(t.get('s')).toEqual([]);
  });
});
