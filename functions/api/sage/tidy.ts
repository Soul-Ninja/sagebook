// POST /api/sage/tidy — the Sage turns messy recipe text into Sagebook's recipe shape (Phase 4A).
// Workers AI through the Pages `AI` binding (no key in code); a per-user daily cap in the `SAGE_KV` namespace.
// The cook always previews the result before anything reaches their draft.
import type { ImportedRecipe } from '../import';

// Workers AI retires models: llama-3.1-8b was removed in late 2026 and every call failed. The backup keeps the Sage working if this one goes too.
export const MODEL = '@cf/meta/llama-4-scout-17b-16e-instruct';
export const BACKUP_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
export const MAX_TEXT = 12_000;
/** Calls per user per UTC day. Guests get fewer: the free allowance (~100 tidy-ups/day) is shared by everyone. */
export const DAILY_CAP = { member: 10, guest: 3 } as const;

export interface TidiedRecipe extends ImportedRecipe {
  riddle?: string;
}
export type TidyError = 'bad_request' | 'too_long' | 'unauthorized' | 'limit' | 'not_configured' | 'ai_failed';
export type TidyResult = { ok: true; recipe: TidiedRecipe; remaining: number } | { ok: false; error: TidyError };

const STATUS: Record<TidyError, number> = { bad_request: 400, too_long: 413, unauthorized: 401, limit: 429, not_configured: 503, ai_failed: 502 };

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

const reply = (body: TidyResult) => Response.json(body, { status: body.ok ? 200 : STATUS[body.error], headers: { 'cache-control': 'no-store' } });

export async function onRequestPost({ request, env }: { request: Request; env: SageEnv }): Promise<Response> {
  const projectId = env.FIREBASE_PROJECT_ID ?? env.VITE_FIREBASE_PROJECT_ID;
  if (!env.AI || !env.SAGE_KV || !projectId) return reply({ ok: false, error: 'not_configured' });

  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  const user = token ? await verifyIdToken(token, projectId, env.AUTH_EMULATOR === 'true') : null;
  if (!user) return reply({ ok: false, error: 'unauthorized' });

  let text: unknown;
  try {
    text = ((await request.json()) as { text?: unknown }).text;
  } catch {
    return reply({ ok: false, error: 'bad_request' });
  }
  if (typeof text !== 'string' || !text.trim()) return reply({ ok: false, error: 'bad_request' });
  if (text.length > MAX_TEXT) return reply({ ok: false, error: 'too_long' });

  // shortcut: KV is eventually consistent, so two calls in the same second can both pass the cap; fine for a soft cost guard.
  const key = `sage:${user.uid}:${new Date().toISOString().slice(0, 10)}`;
  const used = Number(await env.SAGE_KV.get(key)) || 0;
  const cap = user.guest ? DAILY_CAP.guest : DAILY_CAP.member;
  if (used >= cap) return reply({ ok: false, error: 'limit' });

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: text },
  ];
  // Strict JSON mode first; then the same model as plain text asking for JSON; then the backup model.
  const attempt = async (model: string, strict: boolean) => {
    try {
      const out = await env.AI!.run(model, {
        messages: strict ? messages : [...messages, { role: 'user', content: 'Reply with only the JSON object, nothing else.' }],
        ...(strict && { response_format: { type: 'json_schema', json_schema: JSON_SCHEMA } }),
        max_tokens: 2000,
        temperature: 0.2,
      });
      const recipe = sanitize(unwrap(out));
      if (!recipe) console.log(JSON.stringify({ event: 'sage_tidy', ok: false, model, strict, reason: 'shape', got: shapeOf(out) }));
      return recipe;
    } catch (e) {
      console.error(JSON.stringify({ event: 'sage_tidy', ok: false, model, strict, reason: e instanceof Error ? e.message : 'unknown' }));
      return null;
    }
  };

  {
    const recipe = (await attempt(MODEL, true)) ?? (await attempt(MODEL, false)) ?? (await attempt(BACKUP_MODEL, true));
    if (!recipe) return reply({ ok: false, error: 'ai_failed' });
    // Only a tidy-up the cook actually gets counts toward the daily cap.
    await env.SAGE_KV.put(key, String(used + 1), { expirationTtl: 60 * 60 * 48 });
    console.log(JSON.stringify({ event: 'sage_tidy', ok: true, ingredients: recipe.ingredients.length, steps: recipe.steps.length }));
    return reply({ ok: true, recipe, remaining: cap - used - 1 });
  }
}

/** For the logs: the answer's structure (keys and types), never the cook's words. */
function shapeOf(out: unknown): string {
  const inner = out && typeof out === 'object' && 'response' in out ? (out as { response: unknown }).response : out;
  if (typeof inner === 'string') return `string(${inner.length})`;
  if (!inner || typeof inner !== 'object') return typeof inner;
  return Object.entries(inner as Record<string, unknown>).map(([k, v]) => `${k}:${Array.isArray(v) ? `array<${typeof v[0]}>` : typeof v}`).join(',');
}

const SYSTEM_PROMPT = `You are the Sage, a careful cooking assistant. The user pastes a recipe that may be messy: a chat message, notes, or a web page's text.
Rewrite it as structured JSON. Rules:
- Keep the cook's own ingredients, amounts and steps. Never invent ingredients, amounts, times or temperatures that are not in the text.
- One ingredient per line, written as "amount unit name, prep" (for example "2 cups red lentils, rinsed"). Keep "to taste" when there is no amount.
- Steps are short imperative sentences in order, without numbers.
- servings, prepMinutes and cookMinutes only when the text states them.
- riddle: an optional short rhyme (at most two lines) in the playful style of a magic recipe book, about this dish. Leave it out if unsure.
- If the text is not a recipe, return an empty ingredients list and empty steps.`;

const JSON_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    servings: { type: 'number' },
    prepMinutes: { type: 'number' },
    cookMinutes: { type: 'number' },
    ingredients: { type: 'array', items: { type: 'string' } },
    steps: { type: 'array', items: { type: 'string' } },
    riddle: { type: 'string' },
  },
  required: ['title', 'ingredients', 'steps'],
};

/** Workers AI returns `{ response: object | string }` (or the object itself in some shapes). */
export function unwrap(out: unknown): unknown {
  const inner = out && typeof out === 'object' && 'response' in out ? (out as { response: unknown }).response : out;
  if (typeof inner !== 'string') return inner;
  const from = inner.indexOf('{');
  const to = inner.lastIndexOf('}');
  if (from === -1 || to < from) return null;
  try {
    return JSON.parse(inner.slice(from, to + 1)); // the model may wrap the JSON in prose or a code fence
  } catch {
    return null;
  }
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const int = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v) : undefined);
// Small models often write a line as an object ({ quantity, unit, name } or { step: "..." }): join its parts in reading order.
const ORDER = ['quantity', 'amount', 'qty', 'unit', 'name', 'item', 'ingredient', 'text', 'step', 'instruction', 'description', 'note', 'notes'];
function item(x: unknown): unknown {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return x;
  const o = x as Record<string, unknown>;
  const keys = [...ORDER.filter((k) => k in o), ...Object.keys(o).filter((k) => !ORDER.includes(k))];
  const counters = ['step', 'number', 'index', 'id', 'order']; // { step: 1, instruction: "..." }: the 1 is a position, not text
  return keys
    .filter((k) => !(counters.includes(k) && typeof o[k] === 'number'))
    .map((k) => o[k])
    .filter((v) => typeof v === 'string' || typeof v === 'number')
    .join(' ');
}
const lines = (v: unknown, maxItems: number, maxLen: number) =>
  Array.isArray(v) ? v.map((x) => text(item(x), maxLen)).filter(Boolean).slice(0, maxItems) : [];

/** Trust nothing the model returns: clamp every field to what the recipe schema accepts. Null when there's no recipe. */
export function sanitize(raw: unknown): TidiedRecipe | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const ingredients = lines(r.ingredients, 100, 300);
  const steps = lines(r.steps, 60, 2000).map((s) => s.replace(/^(step\s*)?\d+[.):]\s*/i, ''));
  const title = text(r.title, 200);
  if (!ingredients.length && !steps.length) return null;
  const riddle = typeof r.riddle === 'string' ? r.riddle.trim().slice(0, 280) : '';
  const recipe: TidiedRecipe = { title, ingredients, steps };
  const servings = int(r.servings, 1, 1000);
  const prepMinutes = int(r.prepMinutes, 1, 10_080);
  const cookMinutes = int(r.cookMinutes, 1, 10_080);
  if (servings !== undefined) recipe.servings = servings;
  if (prepMinutes !== undefined) recipe.prepMinutes = prepMinutes;
  if (cookMinutes !== undefined) recipe.cookMinutes = cookMinutes;
  if (riddle) recipe.riddle = riddle;
  return recipe;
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
    return { uid: claims.sub, guest: provider === 'anonymous' };
  } catch {
    return null;
  }
}
