// POST /api/sage/youtube — a recipe from a public YouTube video: Gemini opens the link itself, nothing is downloaded here.
// Contract: docs/ARCHITECTURE.md §5.
import { fail, firstAnswer, quotaOf, VIDEO_CAP, WATCH_PROMPT, whoAsks, type SageEnv } from '../../lib/sage';

/** Both free of charge on a key without billing (checked 2027-01-01). Google retires models, hence the backup. */
export const WATCHERS = ['gemini-helium', 'gemini-3.8-flash'] as const;
/** Only the start of a long video: 8 hours a day are free for everyone together. */
const MINUTES = 15;
// Google's terms allow only its paid plan for people in the EEA, the UK and Switzerland.
const PAID_ONLY = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(' '));

export async function onRequestPost({ request, env }: { request: Request; env: SageEnv }): Promise<Response> {
  const key = env.GEMINI_API_KEY;
  if (!key || !env.SAGE_KV || PAID_ONLY.has(request.headers.get('cf-ipcountry') ?? '')) return fail('not_configured');
  const user = await whoAsks(request, env);
  if (typeof user === 'string') return fail(user);
  const { id } = ((await request.json().catch(() => null)) ?? {}) as { id?: unknown };
  if (typeof id !== 'string' || !/^[\w-]{11}$/.test(id)) return fail('bad_request');
  const quota = await quotaOf(env.SAGE_KV, user, 'video', VIDEO_CAP);
  if (!quota) return fail('limit');

  return firstAnswer('video', quota, WATCHERS.map((model) => [model, async () => {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        model,
        stream: true,
        store: false,
        system_instruction: WATCH_PROMPT,
        input: [
          { type: 'video', uri: `https://www.youtube.com/watch?v=${id}`, processing: { type: 'static', end_offset: `${MINUTES * 60}s` } },
          { type: 'text', text: 'Write down the recipe made in this video.' },
        ],
        generation_config: { thinking_level: 'low', max_output_tokens: 6000 },
      }),
    });
    if (!res.ok) throw new Error(`gemini ${res.status}`); // 429: today's free use is gone; 403: key settings
    return res.body;
  }]));
}
