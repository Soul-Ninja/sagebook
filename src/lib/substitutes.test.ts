import { expect, test } from 'vitest';
import { SUBSTITUTES } from '@/data/substitutes';
import { substitutesFor, swapsIn } from './substitutes';

test.each([
  ['what can I use instead of cream?', 'cream'],
  ['alternative for cream', 'cream'],
  ['I don’t have any eggs', 'egg'],
  ['paneer substitute?', 'paneer'],
  ['What can I replace red chilli powder with?', null], // "with" at the end: the AI can take it
  ['how do I replace coconut milk?', 'coconut milk'],
  ['cream ki jagah kya dalu?', 'cream'],
  ['pyaaz ke badle kya use kar sakte hain', 'pyaaz'],
  ['mere paas dahi nahi hai', 'dahi'],
  ['paneer khatam ho gaya', 'paneer'],
  ['we ran out of fresh curry leaves', 'curry leaves'],
])('%s → %s', (q, name) => expect(substitutesFor(q)?.name ?? null).toBe(name));

test.each([
  'Use coconut milk instead of cream',
  'replace cream with yogurt',
  'can I use milk instead of cream?',
  'what can I use instead of cream if I am allergic to nuts?',
  'what can I use instead of saffron?',
  'Make a creamy chicken curry',
  'how much cream?',
  'cream ki jagah doodh dal do',
  'cream nahi hai to kya karu',
  'ye theek nahi hai',
])('leaves to the AI: %s', (q) => expect(substitutesFor(q)).toBeNull());

test('the longest name wins, so coconut milk is not milk', () => {
  expect(swapsIn('200 ml coconut milk')?.name).toBe('coconut milk');
  expect(swapsIn('1 tbsp ginger garlic paste')?.name).toBe('ginger garlic paste');
});

test('no name is listed twice', () => {
  const names = SUBSTITUTES.flatMap((e) => e.names);
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
});
