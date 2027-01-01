import { expect, test } from 'vitest';
import { parseIngredientLine } from '@/engine/units';
import { scaleStep, stepName, withoutScaled } from './steps';

const rows = (f: number, ...lines: string[]) => lines.map((l) => {
  const ingredient = parseIngredientLine(l);
  return { ingredient, qty: ingredient.qty === null ? null : ingredient.qty * f };
});
const FRIED_RICE = ['200 g rice', '2 tbsp oil', '5 cloves garlic, finely chopped', '1 onion, chopped', '½ carrot, chopped', '½ cup cabbage', '1½ tbsp soya sauce', '½ tsp black pepper', '10 mint leaves', 'salt to taste'];

test.each([
  ['Add 2 tbsp oil to a kadai on medium-high flame.', 'Add 4 tbsp oil to a kadai on medium-high flame.'],
  ['Cook 200 g of rice for 12 minutes, then cool for 30 minutes.', 'Cook 400 g of rice for 12 minutes, then cool for 30 minutes.'],
  ['Add 5–6 finely chopped garlic cloves. Fry for 30 seconds.', 'Add 10 finely chopped garlic cloves. Fry for 30 seconds.'],
  ['Add 1 chopped onion and fry 1 minute until the onion is soft.', 'Add 2 chopped onion and fry 1 minute until the onion is soft.'],
  ['Add ½ carrot and ½ cup cabbage.', 'Add 1 carrot and 1 cup cabbage.'],
  ['Heat 1 tbsp oil, and keep the rest.', 'Heat 2 tbsp oil, and keep the rest.'],
  ['Add 1½ tbsp soya sauce, ½ tsp pepper and 10 mint leaves.', 'Add 3 tbsp soya sauce, 1 tsp pepper and 20 mint leaves.'],
  ['Bake at 180 °C. Cut into 4 pieces. Add 100 ml water and 3 tsp oil.', 'Bake at 180 °C. Cut into 4 pieces. Add 100 ml water and 3 tsp oil.'],
])('twice the servings: %s', (from, to) => {
  expect(scaleStep(from, rows(2, ...FRIED_RICE))).toBe(to);
  expect(scaleStep(from, rows(1, ...FRIED_RICE))).toBe(from);
});

test('two ingredients that could be meant: the same amount decides, otherwise the words stay', () => {
  const two = rows(2, '1 tsp chilli powder', '2 tsp coriander powder');
  expect(scaleStep('Add 2 tsp powder.', two)).toBe('Add 4 tsp powder.');
  expect(scaleStep('Add 3 tsp powder.', two)).toBe('Add 3 tsp powder.');
});

test('withoutScaled leaves only what scaling missed', () => {
  expect(withoutScaled('Add 2 tbsp oil and 1 cup water.', rows(2, ...FRIED_RICE))).toBe('Add  oil and 1 cup water.');
});

test('stepName splits off a short name only', () => {
  expect(stepName('Heat the oil: Add 2 tbsp oil.')).toEqual(['Heat the oil:', ' Add 2 tbsp oil.']);
  for (const plain of ['Add 1½ cups water: cover.', 'Mix. Then: rest.', 'Fry.', '']) expect(stepName(plain)).toEqual(['', plain]);
});
