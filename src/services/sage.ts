import type { TidyError } from '../../functions/api/sage/tidy';
import { parseTidy, tokenOf, type TidiedRecipe } from '@/lib/tidy';
import { auth } from '@/services/firebase';

export type TidyOutcome = { ok: true; recipe: TidiedRecipe; remaining: number } | { ok: false; error: TidyError | 'unreachable' | 'stopped' };

/** Longer than the server takes to give up on both models, so its own reason wins. */
const SILENCE_MS = 25_000;

/**
 * Asks the Sage (functions/api/sage/tidy.ts) to tidy pasted recipe text. `onProgress` gets the recipe as it is written.
 * Offline, a dropped connection or a long silence → unreachable; `stop` aborted by the cook → stopped.
 */
export async function tidyRecipe(text: string, onProgress: (r: TidiedRecipe) => void = () => {}, stop?: AbortSignal): Promise<TidyOutcome> {
  const quiet = new AbortController();
  let timer = setTimeout(() => quiet.abort(), SILENCE_MS);
  try {
    const token = await auth.currentUser?.getIdToken();
    const res = await fetch('/api/sage/tidy', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ text }),
      signal: stop ? AbortSignal.any([stop, quiet.signal]) : quiet.signal,
    });
    if (!res.ok || !res.body) return (await res.json()) as { ok: false; error: TidyError };

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let pending = '';
    let answer = '';
    for (;;) {
      const { done, value } = await reader.read();
      clearTimeout(timer);
      timer = setTimeout(() => quiet.abort(), SILENCE_MS);
      pending += done ? '\n' : decoder.decode(value, { stream: true });
      const lines = pending.split('\n');
      pending = lines.pop()!;
      const added = lines.map(tokenOf).join('');
      answer += added;
      const recipe = parseTidy(answer);
      if (done) return recipe ? { ok: true, recipe, remaining: Number(res.headers.get('x-sage-remaining')) } : { ok: false, error: 'ai_failed' };
      if (added && recipe) onProgress(recipe);
    }
  } catch {
    return { ok: false, error: stop?.aborted ? 'stopped' : 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
}
