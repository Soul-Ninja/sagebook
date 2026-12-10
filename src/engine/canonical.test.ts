import { describe, expect, test } from 'vitest';
import { CANONICAL, ingredientDefaults, lookupCanonical, normalizeName } from './canonical';
import { parseIngredientLine } from './units';

describe('dictionary', () => {
  test('is a curated set of about 40 entries with unique ids', () => {
    expect(CANONICAL.length).toBeGreaterThanOrEqual(35);
    expect(CANONICAL.length).toBeLessThanOrEqual(60);
    expect(new Set(CANONICAL.map((e) => e.id)).size).toBe(CANONICAL.length);
  });

  test('every alias resolves to its own entry (no alias is shadowed or duplicated)', () => {
    for (const entry of CANONICAL) {
      for (const alias of entry.aliases) expect(lookupCanonical(alias)?.id, alias).toBe(entry.id);
    }
  });

  test('ids are kebab-case (they are stored in Firestore canonicalIds)', () => {
    for (const { id } of CANONICAL) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });
});

describe('normalizeName', () => {
  test('drops notes, punctuation and plurals', () => {
    expect(normalizeName('All-Purpose Flour (maida), sifted')).toEqual(['all', 'purpose', 'flour']);
    expect(normalizeName('Tomatoes')).toEqual(['tomato']);
  });
});

describe('lookupCanonical', () => {
  test.each([
    ['garlic cloves, minced', 'garlic'],
    ['cloves', 'cloves'],
    ['Whole cloves (laung)', 'cloves'],
    ['red chili powder', 'red-chili-powder'],
    ['dried red chillies', 'chili'],
    ['green chilies, slit', 'chili'],
    ['Kashmiri chilli', 'red-chili-powder'],
    ['coconut milk', 'coconut-milk'],
    ['whole milk', 'milk'],
    ['cottage cheese', 'paneer'],
    ['rice flour', 'flour'],
    ['mustard oil', 'oil'],
    ['mustard seeds', 'mustard-seeds'],
    ['cinnamon stick', 'cinnamon-stick'],
    ['ground cinnamon', 'cinnamon'],
    ['bay leaves', 'bay-leaf'],
    ['Bay leaf', 'bay-leaf'],
    ['unsalted butter', 'butter'],
    ['large eggs', 'egg'],
    ['toor dal, rinsed', 'lentils'],
    ['fresh coriander leaves', 'cilantro'],
  ])('%s → %s', (name, id) => {
    expect(lookupCanonical(name)?.id).toBe(id);
  });

  test.each([['bell pepper'], ['eggplant'], ['1 lemon, zested'], ['saffron'], ['']])('%j is unknown', (name) => {
    expect(lookupCanonical(name)).toBeNull();
  });
});

describe('ingredientDefaults', () => {
  test('known names carry the dictionary defaults', () => {
    expect(ingredientDefaults('salt')).toEqual({ canonicalId: 'salt', scaleMode: 'dampened' });
    expect(ingredientDefaults('baking soda')).toEqual({ canonicalId: 'baking-soda', scaleMode: 'leavening' });
    expect(ingredientDefaults('ghee')).toEqual({ canonicalId: 'ghee', scaleMode: 'dampened', tasteTags: ['richness'] });
  });

  test('unknown names scale linearly with no canonicalId', () => {
    expect(ingredientDefaults('saffron')).toEqual({ scaleMode: 'linear' });
  });

  test('returned tags are a copy, so editing one ingredient never changes the dictionary', () => {
    ingredientDefaults('ghee').tasteTags!.push('heat');
    expect(ingredientDefaults('ghee').tasteTags).toEqual(['richness']);
  });

  test('works on parsed lines end to end', () => {
    const { name } = parseIngredientLine('3 cloves garlic, minced');
    expect(ingredientDefaults(name)).toEqual({ canonicalId: 'garlic', scaleMode: 'discrete', tasteTags: ['aromatic'] });
  });
});
