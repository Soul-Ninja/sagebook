import { expect, test } from 'vitest';
import { ahead, spineOn, tilesOf, type Loop, type Swimmer } from './swim';

const loop: Loop = { x: 300, y: 200, rx: 220, ry: 120, turn: 1 };

test.each<Swimmer>(['carrot', 'chilli', 'fish', 'drumstick'])('a %s is a body of tiles in all its tones, close to its line', (kind) => {
  const spine = spineOn(loop, 1, 180, 0);
  const tiles = tilesOf(kind, spine, 10);
  expect(tiles.length).toBeGreaterThan(35);
  expect(tiles.length).toBeLessThan(140);
  expect(new Set(tiles.map((t) => t.tone))).toEqual(new Set(['main', 'dark', 'soft']));
  for (const t of tiles) expect(Math.min(...spine.map((p) => Math.hypot(p.x - (t.col + 0.5) * 10, p.y - (t.row + 0.5) * 10)))).toBeLessThan(45);
});

test('the body keeps its length and swims as far as asked', () => {
  const s = spineOn(loop, 2, 180, 0);
  const length = s.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - s[i]!.x, p.y - s[i]!.y), 0);
  expect(length).toBeGreaterThan(160);
  expect(length).toBeLessThan(205);
  const [a, b] = [spineOn(loop, 2, 180, 0)[0]!, spineOn(loop, ahead(loop, 2, 5), 180, 0)[0]!];
  expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(5, 0);
});
