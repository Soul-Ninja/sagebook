import { expect, test } from 'vitest';
import { clean, groupReports, plain } from './moderate.mjs';

test('clean strips terminal control codes and hidden direction marks from strangers\' text', () => {
  expect(clean('nice\u001b[2J\u202e recipe\n\n')).toBe('nice [2J  recipe');
  expect(clean(null)).toBe('');
});

test('plain reads REST fields', () => {
  expect(plain({ fields: { title: { stringValue: 'Dal' }, hidden: { booleanValue: false }, n: { integerValue: '3' } } })).toEqual({ title: 'Dal', hidden: false, n: null });
});

test('groupReports puts the most reported recipe first', () => {
  const groups = groupReports([{ postId: 'a' }, { postId: 'b' }, { postId: 'b' }]);
  expect(groups.map((g) => [g.postId, g.list.length])).toEqual([['b', 2], ['a', 1]]);
});
