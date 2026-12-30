// Shared by the Sage's endpoints (functions/api/sage/*): who may ask, how often, and the model's streamed answer.
// Workers AI through the Pages `AI` binding (no key in code); per-user daily caps in the `SAGE_KV` namespace.
// Answers stream straight to the browser, which reads them: no waiting for the last word, and almost no CPU here.

// No JSON mode: it can't stream, and Llama 4 Scout isn't on Cloudflare's JSON-mode list. Measured live 2026-12-25 on a
// 13-ingredient recipe: 84 s with it, 14 s (first words after 2 s) without. Workers AI also retires models, hence the backup.
export const MODELS = ['@cf/meta/llama-4-scout-17b-16e-instruct', '@cf/meta/llama-3.3-70b-instruct-fp8-fast'] as const;
/** A model that hasn't started answering by then is skipped. */
export const START_MS = 10_000;

export type SageError = 'bad_request' | 'too_long' | 'unauthorized' | 'limit' | 'not_configured' | 'ai_failed';

const STATUS: Record<SageError, number> = { bad_request: 400, too_long: 413, unauthorized: 401, limit: 429, not_configured: 503, ai_failed: 502 };

interface Kv {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}
interface Ai {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}
export interface SageEnv {
  AI?: Ai;
  SAGE_KV?: Kv;
  FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  /** Local dev only (set by the Vite middleware): accept the Auth emulator's unsigned tokens. */
  AUTH_EMULATOR?: string;
}

const fail = (error: SageError) => Response.json({ ok: false, error }, { status: STATUS[error], headers: { 'cache-control': 'no-store' } });

/** How the model writes a recipe; src/lib/tidy.ts reads it, even half-written. */
export const RECIPE_FORMAT = `TITLE: name of the dish
SERVES: number
PREP: minutes
COOK: minutes
RIDDLE: a short rhyme about this dish, in the playful style of a magic recipe book
INGREDIENTS:
- 2 cups red lentils, rinsed
- salt to taste
METHOD:
1. First step.
2. Second step.`;

export interface Ask {
  /** Names the daily counter and the log event. */
  name: 'tidy' | 'ask';
  /** Calls per user per UTC day. */
  cap: { member: number; guest: number };
  maxTokens: number;
  /** The model's messages from the request body, or why it can't be used. */
  read: (body: Record<string, unknown>) => { role: 'system' | 'user' | 'assistant'; content: string }[] | SageError;
}

export async function answer({ request, env }: { request: Request; env: SageEnv }, ask: Ask): Promise<Response> {
  const projectId = env.FIREBASE_PROJECT_ID ?? env.VITE_FIREBASE_PROJECT_ID;
  if (!env.AI || !env.SAGE_KV || !projectId) return fail('not_configured');

  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  const user = token ? await verifyIdToken(token, projectId, env.AUTH_EMULATOR === 'true') : null;
  if (!user) return fail('unauthorized');

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail('bad_request');
  }
  const messages = body && typeof body === 'object' ? ask.read(body as Record<string, unknown>) : 'bad_request';
  if (typeof messages === 'string') return fail(messages);

  // shortcut: KV is eventually consistent, so two calls in the same second can both pass the cap; fine for a soft cost guard.
  const key = `${ask.name === 'tidy' ? 'sage' : 'sage-ask'}:${user.uid}:${new Date().toISOString().slice(0, 10)}`;
  const used = Number(await env.SAGE_KV.get(key)) || 0;
  const cap = user.guest ? ask.cap.guest : ask.cap.member;
  if (used >= cap) return fail('limit');

  const input = { messages, stream: true, max_tokens: ask.maxTokens, temperature: 0.2 };
  for (const model of MODELS) {
    const started = Date.now();
    const log = (o: object) => console.log(JSON.stringify({ event: `sage_${ask.name}`, model, ms: Date.now() - started, ...o }));
    try {
      const answer = await startAnswer(env.AI.run(model, input));
      log({ ok: true }); // ms = time to the first words
      // Counted once the answer starts: the allowance is spent from here on. A model that never starts costs the cook nothing.
      await env.SAGE_KV.put(key, String(used + 1), { expirationTtl: 60 * 60 * 48 });
      return new Response(answer, {
        headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-sage-remaining': String(cap - used - 1), 'x-sage-model': model },
      });
    } catch (e) {
      log({ ok: false, reason: e instanceof Error ? e.message : 'unknown' });
    }
  }
  return fail('ai_failed');
}

/** The model's stream once its first bytes are in, so a dead or stuck model can still be swapped. Rejects after START_MS. */
async function startAnswer(run: Promise<unknown>): Promise<ReadableStream> {
  let late = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const first = run.then(async (out) => {
    if (!(out instanceof ReadableStream)) throw new Error('no stream');
    const reader = (out as ReadableStream<Uint8Array>).getReader();
    const { done, value } = await reader.read();
    if (late) return void reader.cancel();
    if (done) throw new Error('empty answer');
    reader.releaseLock();
    return { out, value };
  });
  first.catch(() => {}); // it may still fail after the timeout won
  try {
    const got = await Promise.race([
      first,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          late = true;
          reject(new Error('slow start'));
        }, START_MS);
      }),
    ]);
    const { out, value } = got!;
    const { readable, writable } = new TransformStream();
    void (async () => {
      const w = writable.getWriter();
      await w.write(value);
      w.releaseLock();
      await out.pipeTo(writable);
    })().catch(() => {}); // the cook left, or the model broke off: the browser sees its stream end with an error
    return readable;
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Firebase ID token check (RS256 against Google's published keys) ----------

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
// Google's public signing keys, not request state: safe to reuse across requests until they expire.
let keyCache: { keys: Map<string, CryptoKey>; until: number } | null = null;

async function signingKeys(now: number): Promise<Map<string, CryptoKey>> {
  if (keyCache && keyCache.until > now) return keyCache.keys;
  const res = await fetch(JWKS_URL, { signal: AbortSignal.timeout(5000) });
  const maxAge = Number(res.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1] ?? 3600);
  const { keys } = (await res.json()) as { keys: (JsonWebKey & { kid: string })[] };
  const map = new Map<string, CryptoKey>();
  for (const k of keys) map.set(k.kid, await crypto.subtle.importKey('jwk', k, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']));
  keyCache = { keys: map, until: now + maxAge * 1000 };
  return map;
}

const b64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const json = (s: string) => JSON.parse(new TextDecoder().decode(b64url(s))) as Record<string, unknown>;

/** The signed-in user behind a Firebase ID token, or null. Checks signature, issuer, audience and time. */
export async function verifyIdToken(token: string, projectId: string, emulator = false, now = Date.now()): Promise<{ uid: string; guest: boolean } | null> {
  try {
    const [h, p, sig] = token.split('.');
    if (!h || !p) return null;
    const header = json(h);
    const claims = json(p);
    if (!(emulator && header.alg === 'none')) {
      if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !sig) return null;
      const key = (await signingKeys(now)).get(header.kid);
      if (!key || !(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(sig), new TextEncoder().encode(`${h}.${p}`)))) return null;
    }
    const t = now / 1000;
    if (claims.iss !== `https://securetoken.google.com/${projectId}` || claims.aud !== projectId) return null;
    if (typeof claims.exp !== 'number' || claims.exp <= t || typeof claims.iat !== 'number' || claims.iat > t + 300) return null;
    if (typeof claims.sub !== 'string' || !claims.sub) return null;
    const provider = (claims.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider;
    return { uid: claims.sub, guest: provider === 'anonymous' || claims.email_verified !== true }; // an unconfirmed address is free to make up
  } catch {
    return null;
  }
}
