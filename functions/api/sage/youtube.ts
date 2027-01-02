// POST /api/sage/youtube — a recipe from a public YouTube video: Gemini opens the link itself, nothing is downloaded here.
// Contract: docs/ARCHITECTURE.md §5.
import { askGemini, fail, firstAnswer, geminiKey, quotaOf, VIDEO_CAP, WATCH_PROMPT, whoAsks, type SageEnv } from '../../lib/sage';

/** Both free of charge on a key without billing (checked 2027-01-01). Google retires models, hence the backup. */
export const WATCHERS = ['gemini-helium', 'gemini-3.8-flash'] as const;
/** Only the start of a long video: 8 hours a day are free for everyone together. */
const MINUTES = 15;

export async function onRequestPost({ request, env }: { request: Request; env: SageEnv }): Promise<Response> {
  const key = geminiKey(request, env);
  if (!key || !env.SAGE_KV) return fail('not_configured');
  const user = await whoAsks(request, env);
  if (typeof user === 'string') return fail(user);
  const { id } = ((await request.json().catch(() => null)) ?? {}) as { id?: unknown };
  if (typeof id !== 'string' || !/^[\w-]{11}$/.test(id)) return fail('bad_request');
  const quota = await quotaOf(env.SAGE_KV, user, 'video', VIDEO_CAP);
  if (!quota) return fail('limit');

  return firstAnswer('video', quota, WATCHERS.map((model) => [model, () => askGemini(key, model, WATCH_PROMPT, [
    { type: 'video', uri: `https://www.youtube.com/watch?v=${id}`, processing: { type: 'static', end_offset: `${MINUTES * 60}s` } },
    { type: 'text', text: 'Write down the recipe made in this video.' },
  ], 6000)]));
}
