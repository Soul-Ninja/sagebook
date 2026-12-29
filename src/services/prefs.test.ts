import { expect, test } from 'vitest';
import { paintShape } from './prefs';

const points = (edge: number, ratio = 1.6) => paintShape(edge, ratio).slice(8, -1).split(', ').map((p) => p.split(' ').map(parseFloat) as [number, number]);

test('the paint starts above the screen, ends below it, and keeps its point count so it can animate', () => {
  for (const ratio of [0.46, 1.6, 2.4]) {
    const start = points(-32 - 4 * ratio, ratio);
    const end = points(101, ratio);
    expect(end).toHaveLength(start.length);
    expect(Math.max(...start.map(([, y]) => y))).toBeLessThanOrEqual(0.01);
    expect(Math.min(...end.slice(1, -1).map(([, y]) => y))).toBeGreaterThanOrEqual(100);
    expect(start.flat().every(Number.isFinite)).toBe(true);
  }
});

test('what is painted and what is not share one edge', () => {
  const above = points(40);
  const below = paintShape(40, 1.6, 'below').slice(8, -1).split(', ').map((p) => p.split(' ').map(parseFloat));
  expect(below.slice(1, -1)).toEqual(above.slice(1, -1));
  expect([below[0]![1]! > 100, above[0]![1]! < 0]).toEqual([true, true]);
});
