import { expect, test } from 'vitest';
import { isLand, onGlobe } from './globe';

test('isLand knows its continents and oceans', () => {
  for (const [name, lat, lon] of [['India', 22, 78], ['Brazil', -10, -50], ['Kansas', 38, -98], ['Congo', 0, 22], ['Australia', -25, 133], ['India, a turn later', 22, 438]] as const) expect(isLand(lat, lon), name).toBe(true);
  for (const [name, lat, lon] of [['Pacific', 0, -140], ['Atlantic', 30, -45], ['Indian Ocean', -20, 75]] as const) expect(isLand(lat, lon), name).toBe(false);
});

test('onGlobe: the middle looks at the tilt, the rim ends the disc', () => {
  const mid = onGlobe(0, 0)!;
  expect(mid.lat).toBeCloseTo(21.8, 0);
  expect(mid.lon).toBeCloseTo(0);
  expect(onGlobe(0.9, 0.9)).toBeNull();
  expect(onGlobe(0, -0.5)!.lat).toBeGreaterThan(mid.lat);
  expect(onGlobe(0.5, 0)!.lon).toBeGreaterThan(0);
});
