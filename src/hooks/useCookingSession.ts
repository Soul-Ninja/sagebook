import { useLocal } from '@/hooks/useLocal';
import { KEYS } from '@/services/device';
import { getPrefs } from '@/services/prefs';
import type { Recipe, StepBlock } from '@/types/recipe';

export interface CookProgress {
  checked: string[]; // ingredient ids ticked off
  done: string[]; // step ids marked done
  step: number; // index into the recipe's steps
  tab?: 'ingredients' | 'steps';
  larger: boolean;
}

const START: CookProgress = { checked: [], done: [], step: 0, larger: false };

/** Cooking Mode progress for one recipe, persisted on this device so leaving and returning resumes. */
export function useCookingSession(recipe: Recipe) {
  const [p, setP] = useLocal<CookProgress>(KEYS.cook(recipe.id), { ...START, larger: getPrefs().bigSteps });
  const steps = recipe.blocks.filter((b): b is StepBlock => b.type === 'step');
  const hasIngredients = recipe.blocks.some((b) => b.type === 'ingredient_group' && b.ingredients.length > 0);
  const step = Math.min(p.step, Math.max(steps.length - 1, 0)); // the recipe may have lost steps since
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  return {
    progress: p,
    steps,
    step,
    // Opens on Ingredients until something is checked, then on Steps (UI-PLAN §5).
    tab: !hasIngredients ? 'steps' : (p.tab ?? (p.checked.length ? 'steps' : 'ingredients')),
    hasIngredients,
    setTab: (tab: 'ingredients' | 'steps') => setP((x) => ({ ...x, tab })),
    toggleChecked: (id: string) => setP((x) => ({ ...x, checked: toggle(x.checked, id) })),
    toggleDone: (id: string) => setP((x) => ({ ...x, done: toggle(x.done, id) })),
    goTo: (i: number) => setP((x) => ({ ...x, step: Math.min(Math.max(i, 0), Math.max(steps.length - 1, 0)), tab: 'steps' })),
    setLarger: (larger: boolean) => setP((x) => ({ ...x, larger })),
    /** Returns the previous progress so the caller can offer Undo. */
    reset: () => {
      const previous = p;
      setP({ ...START, larger: p.larger });
      return () => setP(previous);
    },
  };
}
