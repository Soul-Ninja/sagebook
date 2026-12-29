import { useMemo } from 'react';
import { useLocal } from '@/hooks/useLocal';
import { clampServings, scaleRecipe } from '@/lib/scaling';
import { KEYS } from '@/services/device';
import { getPrefs } from '@/services/prefs';
import type { Recipe, ScalingProfile, TasteTag } from '@/types/recipe';

interface View {
  servings: number;
  taste: ScalingProfile;
}

/**
 * Servings + taste for one recipe: a view setting remembered on this device and shared by RecipeDetail
 * and Cooking Mode. Never written to the recipe; the sliders start at its saved scalingProfile.
 */
export function useScalerView(recipe: Recipe) {
  const fallback: View = { servings: clampServings(getPrefs().servings || recipe.baseServings), taste: recipe.scalingProfile ?? {} };
  const [view, setView] = useLocal<View>(KEYS.view(recipe.id), fallback);
  const scaled = useMemo(() => scaleRecipe(recipe, view.servings, view.taste), [recipe, view]);

  return {
    ...view,
    scaled,
    setServings: (n: number) => setView((v) => ({ ...v, servings: clampServings(n) })),
    setTaste: (tag: TasteTag, value: number) => setView((v) => ({ ...v, taste: { ...v.taste, [tag]: value } })),
    resetTaste: () => setView((v) => ({ ...v, taste: recipe.scalingProfile ?? {} })),
  };
}
