import type { ChatTurn } from '../../functions/api/sage/ask';
import type { SageError } from '../../functions/lib/sage';
import { parseTidy, tokenOf, type TidiedRecipe } from '@/lib/tidy';
import { auth } from '@/services/firebase';

type Failed = { ok: false; error: SageError | 'unreachable' | 'stopped' };

/** Longer than the server takes to give up on both models, so its own reason wins. */
const SILENCE_MS = 25_000;

/**
 * Posts to a Sage endpoint and reads its answer as it is written; `onText` gets all of it so far.
 * Offline, a dropped connection or a long silence → unreachable; `stop` aborted by the cook → stopped.
 */
async function ask(path: 'tidy' | 'ask', body: object, onText: (answer: string) => void, stop?: AbortSignal): Promise<{ ok: true; answer: string; remaining: number } | Failed> {
  const quiet = new AbortController();
  let timer = setTimeout(() => quiet.abort(), SILENCE_MS);
  try {
    const token = await auth.currentUser?.getIdToken();
    const res = await fetch(`/api/sage/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
      signal: stop ? AbortSignal.any([stop, quiet.signal]) : quiet.signal,
    });
    if (!res.ok || !res.body) return (await res.json()) as Failed;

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
      if (done) return answer.trim() ? { ok: true, answer, remaining: Number(res.headers.get('x-sage-remaining')) } : { ok: false, error: 'ai_failed' };
      if (added) onText(answer);
    }
  } catch {
    return { ok: false, error: stop?.aborted ? 'stopped' : 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

/** Tidies pasted recipe text (functions/api/sage/tidy.ts). `onProgress` gets the recipe as it is written. */
export async function tidyRecipe(text: string, onProgress: (r: TidiedRecipe) => void = () => {}, stop?: AbortSignal): Promise<{ ok: true; recipe: TidiedRecipe; remaining: number } | Failed> {
  const r = await ask('tidy', { text }, (answer) => {
    const recipe = parseTidy(answer);
    if (recipe) onProgress(recipe);
  }, stop);
  if (!r.ok) return r;
  const recipe = parseTidy(r.answer);
  return recipe ? { ok: true, recipe, remaining: r.remaining } : { ok: false, error: 'ai_failed' };
}

/** Asks about, or for a change to, the recipe (functions/api/sage/ask.ts). Read the answer with parseChat. */
export const askSage = (recipe: string, messages: ChatTurn[], about: string, onText: (answer: string) => void, stop?: AbortSignal) => ask('ask', { recipe, messages, ...(about && { about }) }, onText, stop);
