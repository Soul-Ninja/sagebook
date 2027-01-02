import { describe, expect, test } from 'vitest';
import { formatAmount, formatQty, kitchenFractions } from './format';

describe('spoons and cups snap to readable fractions', () => {
  test.each([
    [0.5, 'cup', '½ cup'],
    [1.5, 'cup', '1½ cups'],
    [1 / 3, 'cup', '⅓ cup'],
    [0.33, 'cup', '⅓ cup'],
    [2 / 3, 'cup', '⅔ cup'],
    [0.75, 'tbsp', '¾ tbsp'],
    [0.25, 'tsp', '¼ tsp'],
    [0.125, 'tsp', '⅛ tsp'],
    [2.26, 'tsp', '2¼ tsp'],
    [1.75, 'tsp', '1¾ tsp'],
    [0.97, 'cup', '1 cup'],
    [2.95, 'cup', '3 cups'],
    [4, 'tbsp', '4 tbsp'],
  ])('%d %s → %s', (qty, unit, expected) => {
    expect(formatAmount(qty, unit)).toBe(expected);
  });

  test('practical minimum: a tiny positive amount shows ⅛, never 0', () => {
    expect(formatAmount(0.01, 'tsp')).toBe('⅛ tsp');
  });
});

describe('metric rounding', () => {
  test.each([
    [0.2, 'g', '1 g'], // minimum
    [7.4, 'g', '7 g'],
    [19.4, 'g', '19 g'],
    [23, 'g', '25 g'],
    [47.6, 'ml', '50 ml'],
    [341, 'g', '340 g'],
    [999, 'ml', '1000 ml'],
    [1260, 'g', '1250 g'],
    [0.01, 'kg', '0.05 kg'], // minimum
    [0.26, 'kg', '0.25 kg'],
    [1.46, 'kg', '1.5 kg'],
    [0.3, 'l', '0.3 l'], // no float noise
    [12.4, 'l', '12 l'],
  ])('%d %s → %s', (qty, unit, expected) => {
    expect(formatAmount(qty, unit)).toBe(expected);
  });
});

describe('counts and other units use quarters', () => {
  test.each([
    [2, null, '2'],
    [2.5, null, '2½'],
    [1.3, null, '1¼'],
    [0.1, null, '¼'], // minimum
    [3, 'clove', '3 cloves'],
    [1, 'clove', '1 clove'],
    [0.5, 'can', '½ can'],
    [1.5, 'pinch', '1½ pinches'],
    [2, 'bunch', '2 bunches'],
    [1.5, 'lb', '1½ lb'],
    [6.1, 'oz', '6 oz'],
    [2, 'jar', '2 jar'], // unknown unit: shown as written, no guessed plural
  ])('%d %s → %s', (qty, unit, expected) => {
    expect(formatAmount(qty, unit)).toBe(expected);
  });
});

describe('edge cases', () => {
  test('"to taste" for a null amount', () => {
    expect(formatAmount(null, 'tsp')).toBe('to taste');
    expect(formatAmount(null, null)).toBe('to taste');
  });

  test('zero stays zero (only positive amounts get a minimum)', () => {
    expect(formatAmount(0, 'g')).toBe('0 g');
    expect(formatQty(0, null)).toEqual({ value: 0, text: '0' });
  });

  test('plural follows the rounded value, not the raw one', () => {
    expect(formatAmount(1.05, 'cup')).toBe('1 cup');
    expect(formatAmount(0.97, 'clove')).toBe('1 clove');
  });
});

test.each([
  ['0.5 tsp grated ginger', '½ tsp grated ginger'],
  ['1.25 cups rice, 0.33 cup oil and .75 tsp salt.', '1¼ cups rice, ⅓ cup oil and ¾ tsp salt.'],
  ['1.5 onions', '1½ onions'],
  ['0.5 to 1 tsp chilli', '½ to 1 tsp chilli'],
  ['1.5 kg chicken, 2.5-3 l water, 0.5 cm slices, 1.5g yeast', '1.5 kg chicken, 2.5-3 l water, 0.5 cm slices, 1.5g yeast'],
  ['1/2 tsp cumin, 1 1/2 cups rice and 2-1/4 cups water', '½ tsp cumin, 1½ cups rice and 2¼ cups water'],
  ['Serve 1/2 to 3/4 cup each.', 'Serve ½ to ¾ cup each.'],
  ['5/8 cup, 11/2 and 1/20', '5/8 cup, 11/2 and 1/20'],
  ['0.4 cup, 10.5% fat', '0.4 cup, 10.5% fat'],
])('kitchenFractions: %s', (from, to) => expect(kitchenFractions(from)).toBe(to));
