import type { Ingredient, ScalingProfile } from '../types/recipe';

// Defaults when a 'dampened' ingredient has no explicit params.
// k = 0.5 with q_max = 3·q_base makes the curve's slope at f = 1 equal linear's, so it never overshoots linear near 1.
export const DAMPENED_MAX_RATIO = 3;
export const DAMPENED_CONVERGENCE = 0.5;
export const DAMPENED_DOWN_EXPONENT = 0.8;
export const LEAVENING_EXPONENT = 0.8;

export function scaleFactor(baseServings: number, targetServings: number): number {
  if (!(baseServings > 0) || !(targetServings > 0)) {
    throw new RangeError(`Servings must be > 0 (base ${baseServings}, target ${targetServings})`);
  }
  return targetServings / baseServings;
}

/** Whole units, never rounding a non-zero amount down to nothing. */
export function roundPractical(x: number): number {
  return x > 0 ? Math.max(1, Math.round(x)) : 0;
}

function dampened(ing: Ingredient, q: number, f: number): number {
  if (f < 1) {
    // Down-scale contract: q·f ≤ result ≤ q, so small batches keep proportionally more seasoning.
    const e = Math.min(ing.scaleExponent ?? DAMPENED_DOWN_EXPONENT, 1);
    return q * f ** e;
  }
  const qMax = Math.max(ing.scaleMax ?? q * DAMPENED_MAX_RATIO, q); // q_max < q would make the curve shrink as f grows
  const k = ing.scaleConvergence ?? DAMPENED_CONVERGENCE;
  return q + (qMax - q) * (1 - f ** -k);
}

/**
 * Scaled quantity for an ingredient at factor f (target / base servings).
 * Taste multipliers apply to every matching tasteTag, before discrete rounding.
 * Returns null for "to taste" (qty null).
 */
export function scaleQty(ing: Ingredient, f: number, taste: ScalingProfile = {}): number | null {
  if (ing.qty === null) return null;
  const q = ing.qty;

  let out: number;
  switch (ing.scaleMode) {
    case 'linear':
    case 'discrete':
      out = q * f;
      break;
    case 'leavening':
      out = q * f ** LEAVENING_EXPONENT;
      break;
    case 'fixed':
      out = q;
      break;
    case 'dampened':
      out = dampened(ing, q, f);
      break;
  }

  for (const tag of ing.tasteTags ?? []) out *= taste[tag] ?? 1;

  return ing.scaleMode === 'discrete' ? roundPractical(out) : out;
}
