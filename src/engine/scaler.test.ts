import { describe, expect, test } from 'vitest';
import type { Ingredient, ScaleMode } from '../types/recipe';
import { roundPractical, scaleFactor, scaleQty } from './scaler';

const ing = (scaleMode: ScaleMode, overrides: Partial<Ingredient> = {}): Ingredient => ({
  id: 'i1',
  qty: 2,
  unit: 'tsp',
  name: 'thing',
  scaleMode,
  ...overrides,
});

const MODES: ScaleMode[] = ['linear', 'dampened', 'discrete', 'leavening', 'fixed'];
const FACTORS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 5, 10, 25, 100];

describe('scaleFactor', () => {
  test('is target / base', () => {
    expect(scaleFactor(4, 10)).toBe(2.5);
  });

  test.each([
    [0, 4],
    [4, 0],
    [-2, 4],
    [Number.NaN, 4],
  ])('rejects base %s / target %s', (base, target) => {
    expect(() => scaleFactor(base, target)).toThrow(RangeError);
  });
});

describe('modes', () => {
  test('linear multiplies by f', () => {
    expect(scaleQty(ing('linear'), 2.5)).toBe(5);
  });

  test('discrete rounds to whole units and never to zero', () => {
    expect(scaleQty(ing('discrete', { qty: 3 }), 1.5)).toBe(5); // 4.5 → 5
    expect(scaleQty(ing('discrete', { qty: 1 }), 0.25)).toBe(1);
    expect(roundPractical(0)).toBe(0);
  });

  test('leavening uses f^0.8', () => {
    expect(scaleQty(ing('leavening'), 2)).toBeCloseTo(2 * 2 ** 0.8);
  });

  test('dampened (f ≥ 1) follows the saturating asymptote', () => {
    const i = ing('dampened', { qty: 1, scaleMax: 4, scaleConvergence: 1 });
    expect(scaleQty(i, 2)).toBeCloseTo(1 + 3 * (1 - 1 / 2)); // 2.5
  });

  test('"to taste" stays null in every mode', () => {
    for (const m of MODES) expect(scaleQty(ing(m, { qty: null }), 3)).toBeNull();
  });
});

describe('round-trip', () => {
  test.each(MODES)('%s returns the base qty at f = 1', (m) => {
    expect(scaleQty(ing(m, { qty: 3 }), 1)).toBe(3);
  });

  test.each(['linear', 'leavening', 'fixed'] as const)('%s: scaling by f then 1/f restores qty', (m) => {
    for (const f of FACTORS) {
      const up = scaleQty(ing(m), f)!;
      expect(scaleQty(ing(m, { qty: up }), 1 / f)).toBeCloseTo(2, 10);
    }
  });
});

describe('monotonicity', () => {
  test.each(MODES)('%s never decreases as f grows', (m) => {
    const out = FACTORS.map((f) => scaleQty(ing(m), f)!);
    for (let i = 1; i < out.length; i++) expect(out[i]).toBeGreaterThanOrEqual(out[i - 1]!);
  });

  test('dampened stays monotonic when scaleMax is set below qty', () => {
    const i = ing('dampened', { qty: 5, scaleMax: 1 });
    expect(scaleQty(i, 10)).toBeGreaterThanOrEqual(5);
  });

  test('dampened (defaults) never exceeds linear above f = 1', () => {
    for (const f of FACTORS.filter((x) => x >= 1)) {
      expect(scaleQty(ing('dampened'), f)!).toBeLessThanOrEqual(scaleQty(ing('linear'), f)! + 1e-12);
    }
  });
});

describe('down-scale contract (dampened, f < 1)', () => {
  test('q·f ≤ result ≤ q, using q·f^e', () => {
    for (const f of FACTORS.filter((x) => x < 1)) {
      const r = scaleQty(ing('dampened'), f)!;
      expect(r).toBeGreaterThanOrEqual(2 * f);
      expect(r).toBeLessThanOrEqual(2);
      expect(r).toBeCloseTo(2 * f ** 0.8);
    }
  });

  test('honors an explicit scaleExponent', () => {
    expect(scaleQty(ing('dampened', { scaleExponent: 0.5 }), 0.25)).toBeCloseTo(1);
  });

  test('clamps scaleExponent > 1 so it never drops below linear', () => {
    expect(scaleQty(ing('dampened', { scaleExponent: 3 }), 0.5)).toBeCloseTo(1);
  });
});

describe('fixed invariance', () => {
  test.each(FACTORS)('qty unchanged at f = %s', (f) => {
    expect(scaleQty(ing('fixed', { qty: 30 }), f)).toBe(30);
  });
});

describe('dampened max-hold', () => {
  test('f = 100 never exceeds q_max', () => {
    const r = scaleQty(ing('dampened', { qty: 1, scaleMax: 4, scaleConvergence: 2 }), 100)!;
    expect(r).toBeLessThanOrEqual(4);
    expect(r).toBeGreaterThan(3.99);
  });

  test('default q_max is 3 × base', () => {
    expect(scaleQty(ing('dampened'), 100)!).toBeLessThanOrEqual(6);
  });
});

describe('taste multipliers', () => {
  const chili = ing('linear', { tasteTags: ['heat'] });

  test('scale only ingredients with a matching tag', () => {
    expect(scaleQty(chili, 2, { heat: 1.5 })).toBe(6);
    expect(scaleQty(ing('linear'), 2, { heat: 1.5 })).toBe(4);
    expect(scaleQty(chili, 2, { richness: 2 })).toBe(4);
  });

  test('stack across multiple tags', () => {
    const ghee = ing('linear', { tasteTags: ['richness', 'aromatic'] });
    expect(scaleQty(ghee, 1, { richness: 2, aromatic: 1.5 })).toBe(6);
  });

  test('apply before discrete rounding', () => {
    const chilies = ing('discrete', { qty: 2, tasteTags: ['heat'] });
    expect(scaleQty(chilies, 1, { heat: 1.3 })).toBe(3); // 2.6 → 3
  });
});
