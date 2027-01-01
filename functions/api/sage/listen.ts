// POST /api/sage/listen — the sound of a cook's own video as text. Body: a WAV file. Contract: docs/ARCHITECTURE.md §5.
import { fail, quotaOf, whoAsks, type SageEnv } from '../../lib/sage';

const MODEL = '@cf/openai/whisper-large-v3-turbo';
/** Three minutes of 16 kHz, 16-bit mono and its header, as src/services/media.ts makes it. */
export const MAX_SOUND = 3 * 60 * 32_000 + 44;
/** A little more than VIDEO_CAP, so a video whose second half failed can be tried again. */
export const LISTEN_CAP = { member: 5, guest: 2 } as const;

export async function onRequestPost({ request, env }: { request: Request; env: SageEnv }): Promise<Response> {
  if (!env.AI || !env.SAGE_KV) return fail('not_configured');
  const user = await whoAsks(request, env);
  if (typeof user === 'string') return fail(user);
  const size = Number(request.headers.get('content-length'));
  if (!size || !request.body || request.headers.get('content-type') !== 'audio/wav') return fail('bad_request');
  if (size > MAX_SOUND) return fail('too_long');
  const quota = await quotaOf(env.SAGE_KV, user, 'listen', LISTEN_CAP);
  if (!quota) return fail('limit');

  const started = Date.now();
  const log = (o: object) => console.log(JSON.stringify({ event: 'sage_listen', ms: Date.now() - started, ...o }));
  try {
    // The sound streams straight through: turning megabytes into base64 here would cost more CPU than the free plan gives.
    const heard = (await env.AI.run(MODEL, { audio: { body: request.body, contentType: 'audio/wav' }, vad_filter: true })) as { text?: unknown };
    if (typeof heard.text !== 'string') throw new Error('no text');
    log({ ok: true });
    await quota.spend();
    return Response.json({ ok: true, text: heard.text.trim() }, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    log({ ok: false, reason: e instanceof Error ? e.message : 'unknown' });
    return fail('ai_failed');
  }
}
