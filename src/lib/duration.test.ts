import { expect, test } from 'vitest';
import { estimateMinutes, minutesIn, timerIn } from './duration';

test.each([
  ['Mix well and leave for 15 minutes.', 15],
  ['Cook for 8–10 minutes, stirring occasionally.', 10],
  ['cook on medium 5-7 min', 7],
  ['Simmer 1 to 2 hours', 120],
  ['Bake 1 hour 30 minutes', 90],
  ['Chill for half an hour', 30],
  ['Rest 1½ hours', 90],
  ['Rest ½ hour', 30],
  ['Bake for an hour, turning every 20 minutes', 60],
  ['Whisk 30 seconds', 0.5],
  ['Add 2 onions and 500 g chicken', 0],
  ['Add 2 minced cloves and 3 mint leaves', 0],
])('%s', (text, minutes) => expect(minutesIn(text)).toBe(minutes));

test.each([
  ['Simmer for 8–10 minutes, stirring every 2 minutes.', 480],
  ['Bake 1 hour 30 minutes.', 5400],
  ['Fry 2 minutes, then simmer 10 minutes.', undefined],
  ['Toast 30 seconds.', undefined],
  ['Serve hot.', undefined],
])('timerIn: %s', (text, seconds) => expect(timerIn(text)).toBe(seconds));

test('the chicken masala that showed "0 min"', () => {
  expect(estimateMinutes(['Leave for 15 minutes.', 'Cook for 8–10 minutes.', 'Cook for 2 minutes.', 'Cook 5–7 minutes.', 'Mix 1 min.', 'High flame 4-5 min.', 'Cook on low 15-18 min.', 'Cook 2-3 min.'])).toBe(60);
  expect(estimateMinutes(['Boil 3 min', 'Boil 4 min'])).toBe(7);
  expect(estimateMinutes(['Serve.'])).toBe(0);
});

test('one timed step among many is not the recipe time', () => {
  expect(estimateMinutes(['Boil the rice.', 'Fry the garlic.', 'Add the egg.', 'Cover and cook for 5 minutes.'])).toBe(0);
  expect(estimateMinutes(['Boil 10 min.', 'Serve.'])).toBe(10);
});
