import type { TidyResult } from '../../functions/api/sage/tidy';
import { auth } from '@/services/firebase';

export type TidyOutcome = TidyResult | { ok: false; error: 'unreachable' };

/** Asks the Sage (functions/api/sage/tidy.ts) to tidy pasted recipe text. Offline or a non-JSON reply → unreachable. */
export async function tidyRecipe(text: string): Promise<TidyOutcome> {
  try {
    const token = await auth.currentUser?.getIdToken();
    const res = await fetch('/api/sage/tidy', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ text }),
    });
    return (await res.json()) as TidyResult;
  } catch {
    return { ok: false, error: 'unreachable' };
  }
}
