// RecipeDetail / Cooking Mode scaler view: scaled, formatted ingredient rows (docs/UI-PLAN.md §4).
import { scaleFactor, scaleQty } from '@/engine/scaler';
import { formatAmount, formatQty } from '@/engine/format';
import type { Ingredient, Recipe, ScaleMode, ScalingProfile, TasteTag } from '@/types/recipe';

export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 200;

/** The 5 slider steps (0.5×–1.5×). */
export const TASTE_STEPS = [
  { value: 0.5, label: 'Less' },
  { value: 0.75, label: 'A little less' },
  { value: 1, label: 'Normal' },
  { value: 1.25, label: 'A little more' },
  { value: 1.5, label: 'More' },
] as const;

export const TASTE_LABELS: Record<TasteTag, string> = { heat: 'Heat', richness: 'Richness', aromatic: 'Aromatic' };

export const MODE_INFO: Record<ScaleMode, { label: string; meaning: string }> = {
  linear: { label: 'Linear', meaning: 'Scales exactly with servings' },
  dampened: { label: 'Gentle', meaning: 'Grows slower than servings, so big batches aren’t over-seasoned' },
  discrete: { label: 'Whole', meaning: 'Rounded to whole pieces' },
  leavening: { label: 'Leavening', meaning: 'Grows a bit slower, like baking powder and yeast' },
  fixed: { label: 'Fixed', meaning: 'Stays the same at any size' },
};

export const allIngredients = (r: Pick<Recipe, 'blocks'>): Ingredient[] =>
  r.blocks.flatMap((b) => (b.type === 'ingredient_group' ? b.ingredients : []));

/** Taste tags used by at least one ingredient: only these get a slider. */
export function recipeTasteTags(r: Pick<Recipe, 'blocks'>): TasteTag[] {
  const used = new Set(allIngredients(r).flatMap((i) => i.tasteTags ?? []));
  return (['heat', 'richness', 'aromatic'] as const).filter((t) => used.has(t));
}

export interface ScaledRow {
  ingredient: Ingredient;
  qty: number | null; // the amount now, unrounded
  amount: string; // "1¾ tsp", "to taste"
  base: string; // the recipe's own amount, for "Why 1¾ tsp?"
  changed: boolean;
  roundedFrom?: string; // discrete rounding that matters: "rounded from 2½"
}

export function scaleIngredient(i: Ingredient, f: number, taste: ScalingProfile): ScaledRow {
  const qty = scaleQty(i, f, taste);
  const amount = formatAmount(qty, i.unit);
  const base = formatAmount(i.qty, i.unit);
  let roundedFrom: string | undefined;
  if (i.scaleMode === 'discrete' && i.qty !== null) {
    const raw = scaleQty({ ...i, scaleMode: 'linear' }, f, taste)!; // same amount before whole-unit rounding
    const { value, text } = formatQty(raw, null);
    if (raw > 0 && !Number.isInteger(value)) roundedFrom = text;
  }
  return { ingredient: i, qty, amount, base, changed: amount !== base, ...(roundedFrom && { roundedFrom }) };
}

export function scaleRecipe(recipe: Recipe, servings: number, taste: ScalingProfile) {
  const factor = scaleFactor(recipe.baseServings, servings);
  const groups = recipe.blocks.flatMap((b) =>
    b.type === 'ingredient_group'
      ? [{ id: b.id, name: b.name, rows: b.ingredients.map((i) => scaleIngredient(i, factor, taste)) }]
      : [],
  );
  const rows = groups.flatMap((g) => g.rows);
  return {
    factor,
    groups,
    byId: new Map(rows.map((r) => [r.ingredient.id, r])),
    hasNonLinear: rows.some((r) => r.ingredient.scaleMode !== 'linear' && r.ingredient.qty !== null),
  };
}

/** "×2.5", "×0.75", "×1" */
export const factorText = (f: number) => `×${Number(f.toFixed(2))}`;

export const clampServings = (n: number) => Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, Math.round(n)));
