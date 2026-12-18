import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DAILY_CAP, MAX_TEXT, MODEL, onRequestPost, sanitize, unwrap, verifyIdToken, type SageEnv } from '../functions/api/sage/tidy';

const PROJECT = 'demo-sagebook';
const NOW = Date.UTC(2026, 11, 17, 12);
const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const claims = (over: Record<string, unknown> = {}) => ({
  iss: `https://securetoken.google.com/${PROJECT}`,
  aud: PROJECT,
  sub: 'u1',
  iat: NOW / 1000 - 60,
  exp: NOW / 1000 + 3600,
  firebase: { sign_in_provider: 'google.com' },
  ...over,
});
const emulatorToken = (over?: Record<string, unknown>) => `${b64({ alg: 'none' })}.${b64(claims(over))}.`;

function kv() {
  const store = new Map<string, string>();
  return { store, get: async (k: string) => store.get(k) ?? null, put: async (k: string, v: string) => void store.set(k, v) };
}
const env = (over: Partial<SageEnv> = {}): SageEnv => ({
  AI: { run: vi.fn(async () => ({ response: { title: 'Dal', ingredients: ['1 cup lentils'], steps: ['Boil.'], riddle: 'Stir it slow.' } })) },
  SAGE_KV: kv(),
  VITE_FIREBASE_PROJECT_ID: PROJECT,
  AUTH_EMULATOR: 'true',
  ...over,
});
const post = (body: unknown, token: string | null = emulatorToken()) =>
  new Request('https://x/api/sage/tidy', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

afterEach(() => vi.useRealTimers());

describe('sanitize', () => {
  test('keeps the recipe, clamps numbers, strips step numbering', () => {
    expect(sanitize({ title: '  Dal  ', servings: 4.4, prepMinutes: -3, cookMinutes: 30, ingredients: ['1 cup lentils', '', 7], steps: ['1. Boil', 'Step 2: Serve'], riddle: ' Stir it slow. ' })).toEqual({
      title: 'Dal',
      servings: 4,
      cookMinutes: 30,
      ingredients: ['1 cup lentils'],
      steps: ['Boil', 'Serve'],
      riddle: 'Stir it slow.',
    });
  });

  test('no ingredients and no steps is not a recipe', () => {
    expect(sanitize({ title: 'Hello', ingredients: [], steps: [] })).toBeNull();
    expect(sanitize('nope')).toBeNull();
  });

  test('caps list sizes and text length', () => {
    const r = sanitize({ title: 'x'.repeat(500), ingredients: Array.from({ length: 150 }, () => 'salt'), steps: ['y'.repeat(3000)] })!;
    expect(r.title).toHaveLength(200);
    expect(r.ingredients).toHaveLength(100);
    expect(r.steps[0]).toHaveLength(2000);
  });
});

test('unwrap accepts an object, a JSON string or a bare object', () => {
  expect(unwrap({ response: { a: 1 } })).toEqual({ a: 1 });
  expect(unwrap({ response: '{"a":1}' })).toEqual({ a: 1 });
  expect(unwrap({ response: 'not json' })).toBeNull();
  expect(unwrap({ a: 1 })).toEqual({ a: 1 });
});

describe('verifyIdToken', () => {
  test('emulator tokens only when the emulator flag is on', async () => {
    expect(await verifyIdToken(emulatorToken(), PROJECT, true, NOW)).toEqual({ uid: 'u1', guest: false });
    expect(await verifyIdToken(emulatorToken(), PROJECT, false, NOW)).toBeNull();
  });

  test('rejects wrong project, expired and guest-flags anonymous users', async () => {
    expect(await verifyIdToken(emulatorToken({ aud: 'other' }), PROJECT, true, NOW)).toBeNull();
    expect(await verifyIdToken(emulatorToken({ exp: NOW / 1000 - 1 }), PROJECT, true, NOW)).toBeNull();
    expect(await verifyIdToken(emulatorToken({ firebase: { sign_in_provider: 'anonymous' } }), PROJECT, true, NOW)).toEqual({ uid: 'u1', guest: true });
  });

  test('checks an RS256 signature against Google’s published keys', async () => {
    const pair = (await crypto.subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['sign', 'verify'],
    )) as CryptoKeyPair;
    const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' };
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ keys: [jwk] })));
    const head = b64({ alg: 'RS256', kid: 'k1' });
    const body = b64(claims());
    const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(`${head}.${body}`)));
    const sigB64 = btoa(String.fromCharCode(...sig)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
    expect(await verifyIdToken(`${head}.${body}.${sigB64}`, PROJECT, false, NOW)).toEqual({ uid: 'u1', guest: false });
    expect(await verifyIdToken(`${head}.${b64(claims({ sub: 'evil' }))}.${sigB64}`, PROJECT, false, NOW)).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe('onRequestPost', () => {
  beforeEach(() => vi.useFakeTimers({ now: NOW, toFake: ['Date'] }));

  test('a tidy-up returns the recipe and the calls left today', async () => {
    const e = env();
    const res = await onRequestPost({ request: post({ text: 'dal: lentils, boil' }), env: e });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, recipe: { title: 'Dal', ingredients: ['1 cup lentils'], steps: ['Boil.'], riddle: 'Stir it slow.' }, remaining: DAILY_CAP.member - 1 });
    expect(e.AI!.run).toHaveBeenCalledWith(MODEL, expect.objectContaining({ response_format: expect.objectContaining({ type: 'json_schema' }) }));
  });

  test.each([
    ['no AI binding', env({ AI: undefined }), post({ text: 'x' }), 503, 'not_configured'],
    ['no KV binding', env({ SAGE_KV: undefined }), post({ text: 'x' }), 503, 'not_configured'],
    ['no token', env(), post({ text: 'x' }, null), 401, 'unauthorized'],
    ['bad JSON', env(), post('{'), 400, 'bad_request'],
    ['empty text', env(), post({ text: '  ' }), 400, 'bad_request'],
    ['too long', env(), post({ text: 'x'.repeat(MAX_TEXT + 1) }), 413, 'too_long'],
  ])('%s', async (_name, e, request, status, error) => {
    const res = await onRequestPost({ request, env: e });
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ ok: false, error });
  });

  test('guests hit their smaller daily cap', async () => {
    const e = env();
    const guest = emulatorToken({ firebase: { sign_in_provider: 'anonymous' } });
    for (let i = 0; i < DAILY_CAP.guest; i++) expect((await onRequestPost({ request: post({ text: 'x' }, guest), env: e })).status).toBe(200);
    const res = await onRequestPost({ request: post({ text: 'x' }, guest), env: e });
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ ok: false, error: 'limit' });
  });

  test('a model error or an unusable answer is ai_failed', async () => {
    const thrown = env({ AI: { run: vi.fn(async () => { throw new Error("JSON Mode couldn't be met"); }) } });
    expect((await onRequestPost({ request: post({ text: 'x' }), env: thrown })).status).toBe(502);
    const empty = env({ AI: { run: vi.fn(async () => ({ response: { title: 'x', ingredients: [], steps: [] } })) } });
    expect(await (await onRequestPost({ request: post({ text: 'x' }), env: empty })).json()).toEqual({ ok: false, error: 'ai_failed' });
  });

  test('failed tidy-ups do not use up the daily cap', async () => {
    const run = vi.fn(async () => { throw new Error('model retired'); });
    const e = env({ AI: { run } });
    const guest = emulatorToken({ firebase: { sign_in_provider: 'anonymous' } });
    for (let i = 0; i < DAILY_CAP.guest + 2; i++) expect((await onRequestPost({ request: post({ text: 'x' }, guest), env: e })).status).toBe(502);
    expect(run).toHaveBeenCalledTimes((DAILY_CAP.guest + 2) * 3); // strict, plain, backup model each time
  });

  test('when strict JSON mode fails, one plain retry is read from prose', async () => {
    const run = vi.fn()
      .mockRejectedValueOnce(new Error("JSON Mode couldn't be met"))
      .mockResolvedValueOnce({ response: 'Here you go:\n```json\n{"title":"Pasta","ingredients":["200 g pasta"],"steps":["Boil."]}\n```' });
    const res = await onRequestPost({ request: post({ text: 'x' }), env: env({ AI: { run } }) });
    expect(run).toHaveBeenCalledTimes(2);
    expect(run.mock.calls[1]![1]).not.toHaveProperty('response_format');
    expect(await res.json()).toMatchObject({ ok: true, recipe: { title: 'Pasta', ingredients: ['200 g pasta'] } });
  });
});

test('sanitize reads ingredient and step objects as lines', () => {
  const r = sanitize({
    title: 'Pasta',
    ingredients: [{ name: 'pasta', quantity: '200', unit: 'g' }, { item: 'onion', amount: 1 }, '2 tbsp oil'],
    steps: [{ step: 1, instruction: 'Boil the pasta.' }],
  });
  expect(r?.ingredients).toEqual(['200 g pasta', '1 onion', '2 tbsp oil']);
  expect(r?.steps).toEqual(['Boil the pasta.']);
});
