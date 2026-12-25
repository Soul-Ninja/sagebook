import { describe, expect, test } from 'vitest';
import { STARTERS } from '@/data/starters';
import { stickerFor } from './stickers';

const recipe = (title: string, ...ingredients: string[]) => ({
  title,
  blocks: [{ type: 'ingredient_group' as const, id: 'g', name: 'g', ingredients: ingredients.map((name, i) => ({ id: String(i), qty: 1, unit: null, name, scaleMode: 'linear' as const })) }],
});

describe('stickerFor', () => {
  test('the title decides first, then the ingredients in order', () => {
    expect(stickerFor(recipe('Lemon cake', 'eggs'))).toBe('lemon');
    expect(stickerFor(recipe('Friday special', 'salt', 'carrots', 'garlic'))).toBe('carrot');
  });

  test('never claims food that is not there', () => {
    expect(stickerFor(recipe('Eggplant bake', 'eggplant'))).toBe('pot');
    expect(stickerFor(recipe('', 'black pepper'))).not.toBe('drumstick');
    expect(stickerFor({ title: 'Mystery', blocks: [] })).toBe('pot');
  });

  test('every starter recipe gets a specific sticker', () => {
    for (const r of STARTERS) expect(stickerFor(r), r.title).not.toBe('pot');
  });
});
