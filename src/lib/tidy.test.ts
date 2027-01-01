import { expect, test } from 'vitest';
import { parseTidy, tokenOf } from './tidy';

const ANSWER = `TITLE: Chicken masala
SERVES: 2
PREP: 15 min
COOK: 45
RIDDLE: Stir it slow.
INGREDIENTS:
- 500 g chicken
- 1.5 tbsp oil
METHOD:
1. Wash the chicken.
2. Add 1.5 cups water: cover.`;

test('reads every part of the answer', () => {
  expect(parseTidy(ANSWER)).toEqual({
    title: 'Chicken masala', servings: 2, prepMinutes: 15, cookMinutes: 45, riddle: 'Stir it slow.',
    ingredients: ['500 g chicken', '1½ tbsp oil'],
    steps: ['Wash the chicken.', 'Add 1½ cups water: cover.'],
  });
});

test('a half-written answer gives the recipe so far', () => {
  expect(parseTidy('TITLE: Chick')).toBeNull();
  expect(parseTidy(ANSWER.slice(0, ANSWER.indexOf(' oil')))).toMatchObject({ title: 'Chicken masala', ingredients: ['500 g chicken', '1½ tbsp'], steps: [] });
  expect(parseTidy(ANSWER.slice(0, ANSWER.indexOf(' Add 1.5')))!.steps).toEqual(['Wash the chicken.']);
});

test('copes with markdown, other headings and unknown values', () => {
  expect(parseTidy('**TITLE:** Dal\nSERVES: unknown\nPREP:\n## Ingredients:\n* 1 cup lentils\n**Steps:**\nStep 1: Boil.')).toEqual({ title: 'Dal', ingredients: ['1 cup lentils'], steps: ['Boil.'] });
});

test('not a recipe is null; sizes are capped to the recipe schema', () => {
  expect(parseTidy('NOT A RECIPE')).toBeNull();
  const big = parseTidy(`TITLE: ${'x'.repeat(500)}\nSERVES: 9999\nINGREDIENTS:\n${'- salt\n'.repeat(150)}METHOD:\n${'1. stir\n'.repeat(90)}`)!;
  expect(big.title).toHaveLength(200);
  expect(big.ingredients).toHaveLength(100);
  expect(big.steps).toHaveLength(60);
  expect(big.servings).toBeUndefined();
});

test('tokenOf reads both stream shapes, numbers, and ignores the rest', () => {
  expect(tokenOf('data: {"response":" hi"}')).toBe(' hi');
  expect(tokenOf('data: {"response":2}')).toBe('2');
  expect(tokenOf('data: {"choices":[{"delta":{"content":"yo"}}]}')).toBe('yo');
  expect(tokenOf('data: {"index":1,"delta":{"text":"1 cup","type":"text"},"event_type":"step.delta"}')).toBe('1 cup');
  expect(tokenOf('data: {"index":0,"delta":{"signature":"x","type":"thought_signature"}}')).toBe('');
  expect(tokenOf('data: {"response":null}')).toBe('');
  expect(tokenOf('data: [DONE]')).toBe('');
  expect(tokenOf(': ping')).toBe('');
});

test('a rhyme over two lines stays a rhyme', () => {
  expect(parseTidy('RIDDLE: Rice so fine,\nmakes it shine.\nINGREDIENTS:\n- rice')).toMatchObject({ title: '', riddle: 'Rice so fine,\nmakes it shine.', ingredients: ['rice'] });
});

test('servings stay out of the name', () => {
  const name = (title: string) => parseTidy(`TITLE: ${title}\nINGREDIENTS:\n- rice`)!.title;
  for (const end of ['for 2 People', 'for 2', '(for 2-3 people)', 'for two people', '(serves 4)', '- Serves 4']) expect(name(`Fried Rice ${end}`)).toBe('Fried Rice');
  for (const kept of ['Steak for Two', 'Food for Hungry People', 'Chicken 65', 'For 2']) expect(name(kept)).toBe(kept);
});

test('tips from the text are kept, filler is not', () => {
  const tips = (t: string) => parseTidy(`TITLE: Egg fried rice\nINGREDIENTS:\n- rice\nMETHOD:\n1. Fry.\nTIPS:${t}`)!.tips;
  expect(tips('\n- Sprinkle 1 tbsp water for softer rice.\n- Use leftover rice.')).toEqual(['Sprinkle 1 tbsp water for softer rice.', 'Use leftover rice.']);
  for (const filler of [' None', '\n- None.', '\n- a tip from the text', '\n- N/A', '']) expect(tips(filler)).toBeUndefined();
  expect(tips('\n- None of the egg should brown.')).toHaveLength(1);
});

test('a recipe written twice is read once', () => {
  const once = `${ANSWER}\nSWAPS:\n- oil: ghee`;
  expect(parseTidy(`${once}\n\nRECIPE\n${once}`)).toEqual(parseTidy(once));
  expect(parseTidy(`${once}\n${once.slice(0, 60)}`)).toEqual(parseTidy(once));
});
