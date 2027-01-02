import type { ChatTurn } from '../../functions/api/sage/ask';
import type { SageError } from '../../functions/lib/sage';
import { parseTidy, tokenOf, type TidiedRecipe } from '@/lib/tidy';
import { auth } from '@/services/firebase';

type Failed = { ok: false; error: SageError | 'unreachable' | 'stopped' };

/** Longer than the server takes to give up on all four models (10 s each), so its own reason wins. */
const SILENCE_MS = 45_000;
/** A model says nothing while it watches. */
const WATCHING_MS = 120_000;
type Writer = 'tidy' | 'look' | 'youtube';

const credentials = async (): Promise<Record<string, string>> => {
  const token = await auth.currentUser?.getIdToken();
  return token ? { authorization: `Bearer ${token}` } : {};
};

/**
 * Posts to a Sage endpoint and reads its answer as it is written; `onText` gets all of it so far.
 * Offline, a dropped connection or a long silence → unreachable; `stop` aborted by the cook → stopped.
 */
async function ask(path: Writer | 'ask' | 'chat', body: object, onText: (answer: string) => void, stop?: AbortSignal): Promise<{ ok: true; answer: string; remaining: number } | Failed> {
  const quiet = new AbortController();
  const patience = path === 'look' || path === 'youtube' ? WATCHING_MS : SILENCE_MS;
  let timer = setTimeout(() => quiet.abort(), patience);
  try {
    const res = await fetch(`/api/sage/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await credentials()) },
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
      timer = setTimeout(() => quiet.abort(), patience);
      pending += done ? '\n' : decoder.decode(value, { stream: true });
      const lines = pending.split('\n');
      pending = lines.pop()!;
      if (lines.some((l) => l.startsWith('data:') && l.includes('"event_type":"error"'))) return { ok: false, error: 'ai_failed' }; // Gemini broke off: half a recipe must not pass for a whole one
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

/** A recipe from pasted text, from pictures, or from a YouTube video (functions/api/sage/). `onProgress` gets it as it is written. */
export async function writeRecipe(from: Writer, body: object, onProgress: (r: TidiedRecipe) => void = () => {}, stop?: AbortSignal): Promise<{ ok: true; recipe: TidiedRecipe; remaining: number } | Failed> {
  const r = await ask(from, body, (answer) => {
    const recipe = parseTidy(answer);
    if (recipe) onProgress(recipe);
  }, stop);
  if (!r.ok) return r;
  const recipe = parseTidy(r.answer);
  return recipe ? { ok: true, recipe, remaining: r.remaining } : { ok: false, error: 'ai_failed' };
}

/** Asks for a recipe or a change to it ('ask'), or just talks about it ('chat'). Read the answer with parseChat. */
export const askSage = (path: 'ask' | 'chat', recipe: string, messages: ChatTurn[], about: string, onText: (answer: string) => void, stop?: AbortSignal) => ask(path, { recipe, messages, ...(about && { about }) }, onText, stop);

/** What is said in a WAV file (functions/api/sage/listen.ts). */
export async function listen(sound: Blob, stop: AbortSignal): Promise<{ ok: true; text: string } | Failed> {
  try {
    const res = await fetch('/api/sage/listen', { method: 'POST', headers: { 'content-type': 'audio/wav', ...(await credentials()) }, body: sound, signal: AbortSignal.any([stop, AbortSignal.timeout(WATCHING_MS)]) });
    return (await res.json()) as { ok: true; text: string } | Failed;
  } catch {
    return { ok: false, error: stop.aborted ? 'stopped' : 'unreachable' };
  }
}
