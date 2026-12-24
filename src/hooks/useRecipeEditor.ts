import { useState } from 'react';
import { useLocal } from '@/hooks/useLocal';
import { emptyDraft, fromRecipe, validateDraft, type EditorDraft, type FieldError } from '@/lib/editor';
import { KEYS } from '@/services/device';
import { newRecipeId, saveRecipe, type CommitResult } from '@/services/recipes';
import type { Recipe } from '@/types/recipe';

export type EditorTarget = { kind: 'new'; authorId: string; cookbookId: string } | { kind: 'edit'; recipe: Recipe };

/**
 * Block editor state (docs/UI-PLAN.md §3). Every change is autosaved as a device-local draft, so a
 * reload, killed tab or navigation never loses work; the recipe itself is written only on save().
 */
export function useRecipeEditor(target: EditorTarget) {
  const key = KEYS.draft(target.kind === 'new' ? 'new' : target.recipe.id);
  const [stored, setStored] = useLocal<EditorDraft | null>(key, null);
  const [initial] = useState(() =>
    target.kind === 'new' ? emptyDraft(newRecipeId(), target.authorId, target.cookbookId) : fromRecipe(target.recipe),
  );
  // A draft left over from an earlier visit: shown as-is, with a banner offering to discard it.
  const [resumed] = useState(stored !== null);
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const draft = stored ?? initial;

  return {
    draft,
    /** Unsaved changes exist (for an existing recipe: differs from what's saved). */
    dirty: stored !== null,
    resumed: resumed && stored !== null,
    errors,
    saving,
    saveError,
    // Applies to the latest stored draft, so a change that lands after an await (import) never reverts newer typing.
    update: (change: (d: EditorDraft) => EditorDraft) => setStored((prev) => change(prev ?? initial)),
    /** Drop the device draft and go back to the saved recipe (or a blank one). */
    discard: () => {
      setStored(undefined);
      setErrors([]);
    },
    /** Validates, then writes. null = invalid (errors set) or failed (saveError set); input is never cleared. */
    save: async (): Promise<{ recipeId: string; title: string; result: CommitResult } | null> => {
      const checked = validateDraft(draft);
      setErrors(checked.ok ? [] : checked.errors);
      if (!checked.ok) return null;
      setSaving(true);
      setSaveError(false);
      try {
        // From the live recipe, not the draft: sharing may have changed since the draft was started.
        const published = target.kind === 'edit' ? target.recipe.published : undefined;
        const result = await saveRecipe({ ...checked.recipe, published });
        setStored(undefined);
        return { recipeId: checked.recipe.id, title: checked.recipe.title, result };
      } catch {
        setSaveError(true);
        return null;
      } finally {
        setSaving(false);
      }
    },
  };
}
