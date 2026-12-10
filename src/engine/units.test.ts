import { describe, expect, test } from 'vitest';
import { parseIngredientLine, parseQuantity, singularKey, toUnit, UNITS } from './units';

describe('parseQuantity', () => {
  test.each([
    ['2', 2],
    ['1.5', 1.5],
    ['.5', 0.5],
    ['1/2', 0.5],
    ['3 / 4', 0.75],
    ['1⁄3', 1 / 3], // U+2044 fraction slash
    ['1 1/2', 1.5],
    ['½', 0.5],
    ['1½', 1.5],
    ['1 ½', 1.5],
    ['2¾', 2.75],
    ['⅛', 0.125],
  ])('%s → %d', (input, expected) => {
    expect(parseQuantity(input)?.value).toBeCloseTo(expected, 10);
  });

  test('returns the text after the amount', () => {
    expect(parseQuantity('1½ cups flour')).toEqual({ value: 1.5, rest: ' cups flour' });
  });

  test.each([['2-3 chilies'], ['2 – 3 chilies'], ['2 to 3 chilies']])('a range keeps the lower bound: %s', (input) => {
    expect(parseQuantity(input)).toEqual({ value: 2, rest: ' chilies' });
  });

  test.each([['salt'], [''], ['0'], ['1/0'], ['-2'], ['to taste']])('no usable amount: %j', (input) => {
    expect(parseQuantity(input)).toBeNull();
  });

  test('"1 tomato" is not a range', () => {
    expect(parseQuantity('1 tomato')).toEqual({ value: 1, rest: ' tomato' });
  });
});

describe('toUnit', () => {
  test.each([
    ['tsp', 'tsp'], ['teaspoons', 'tsp'], ['Tbsp.', 'tbsp'], ['tbs', 'tbsp'], ['tablespoon', 'tbsp'],
    ['cups', 'cup'], ['g', 'g'], ['grams', 'g'], ['gms', 'g'], ['kg', 'kg'], ['kgs', 'kg'],
    ['ml', 'ml'], ['litres', 'l'], ['L', 'l'], ['oz', 'oz'], ['lbs', 'lb'], ['pinches', 'pinch'],
    ['cloves', 'clove'], ['tins', 'can'], ['pcs', 'piece'], ['bunches', 'bunch'],
  ])('%s → %s', (word, unit) => {
    expect(toUnit(word)).toBe(unit);
  });

  test.each([['large'], ['salt'], ['onion'], ['to'], ['c']])('%s is not a unit', (word) => {
    expect(toUnit(word)).toBeNull();
  });

  test('aliases never collide across units', () => {
    const seen = new Map<string, string>();
    for (const [unit, def] of Object.entries(UNITS)) {
      for (const alias of def.aliases) {
        const key = singularKey(alias);
        expect(seen.get(key) ?? unit, `${alias} claimed by ${seen.get(key)} and ${unit}`).toBe(unit);
        seen.set(key, unit);
      }
    }
  });
});

describe('singularKey', () => {
  test('singular and plural meet at one key (spelling variants are dictionary aliases, not this)', () => {
    expect(singularKey('chilies')).toBe(singularKey('chili'));
    expect(singularKey('chillies')).toBe(singularKey('chilli'));
    expect(singularKey('chilli')).not.toBe(singularKey('chili'));
    expect(singularKey('tomatoes')).toBe('tomato');
    expect(singularKey('peaches')).toBe('peach');
    expect(singularKey('berries')).toBe(singularKey('berry'));
    expect(singularKey('glass')).toBe('glass');
  });
});

describe('parseIngredientLine', () => {
  test.each([
    ['1½ cups flour, sifted', { qty: 1.5, unit: 'cup', name: 'flour, sifted' }],
    ['2 cups of rice', { qty: 2, unit: 'cup', name: 'rice' }],
    ['200g paneer', { qty: 200, unit: 'g', name: 'paneer' }],
    ['1/2 tsp. salt', { qty: 0.5, unit: 'tsp', name: 'salt' }],
    ['1 1/2 Tbsp ghee', { qty: 1.5, unit: 'tbsp', name: 'ghee' }],
    ['3 cloves garlic, minced', { qty: 3, unit: 'clove', name: 'garlic, minced' }],
    ['2 large eggs', { qty: 2, unit: null, name: 'large eggs' }],
    ['2-3 green chillies', { qty: 2, unit: null, name: 'green chillies' }],
    ['a pinch of hing', { qty: 1, unit: 'pinch', name: 'hing' }],
    ['An ounce of cheese', { qty: 1, unit: 'oz', name: 'cheese' }],
    ['a few curry leaves', { qty: null, unit: null, name: 'a few curry leaves' }],
    ['Salt to taste', { qty: null, unit: null, name: 'Salt to taste' }],
    ['4 cloves', { qty: 4, unit: null, name: 'cloves' }],
    ['a pinch', { qty: 1, unit: null, name: 'pinch' }],
    ['  1   can   coconut milk ', { qty: 1, unit: 'can', name: 'coconut milk' }],
    ['', { qty: null, unit: null, name: '' }],
  ])('%j', (line, expected) => {
    expect(parseIngredientLine(line)).toEqual(expected);
  });

  test('is deterministic', () => {
    const line = '1 ½ cups whole-wheat flour (atta)';
    expect(parseIngredientLine(line)).toEqual(parseIngredientLine(line));
  });
});
