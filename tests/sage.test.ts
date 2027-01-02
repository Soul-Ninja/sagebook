import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DAILY_CAP, MAX_TEXT, onRequestPost } from '../functions/api/sage/tidy';
import { DAILY_CAP as CHAT_CAP, onRequestPost as onChat } from '../functions/api/sage/chat';
import { LISTEN_CAP, MAX_SOUND, onRequestPost as onListen } from '../functions/api/sage/listen';
import { MAX_PICTURES, onRequestPost as onLook } from '../functions/api/sage/look';
import { onRequestPost as onYouTube, WATCHERS } from '../functions/api/sage/youtube';
import { BACKUPS, MODELS, START_MS, WATCH_MS, VIDEO_CAP, verifyIdToken, type SageEnv } from '../functions/lib/sage';
import { DAILY_CAP as ASK_CAP, MAX_CHARS, OFF_TOPIC, onRequestPost as onAsk } from '../functions/api/sage/ask';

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
  email_verified: true,
  ...over,
});
const emulatorToken = (over?: Record<string, unknown>) => `${b64({ alg: 'none' })}.${b64(claims(over))}.`;

function kv() {
  const store = new Map<string, string>();
  return { store, get: async (k: string) => store.get(k) ?? null, put: async (k: string, v: string) => void store.set(k, v) };
}
const sse = (...tokens: string[]) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      for (const t of tokens) c.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ response: t })}\n\n`));
      c.close();
    },
  });
const env = (over: Partial<SageEnv> = {}): SageEnv => ({
  AI: { run: vi.fn(async () => sse('TITLE: Dal\n', 'METHOD:\n1. Boil.')) },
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

describe('verifyIdToken', () => {
  test('emulator tokens only when the emulator flag is on', async () => {
    expect(await verifyIdToken(emulatorToken(), PROJECT, true, NOW)).toEqual({ uid: 'u1', guest: false });
    expect(await verifyIdToken(emulatorToken(), PROJECT, false, NOW)).toBeNull();
  });

  test('rejects wrong project, expired and guest-flags anonymous users', async () => {
    expect(await verifyIdToken(emulatorToken({ aud: 'other' }), PROJECT, true, NOW)).toBeNull();
    expect(await verifyIdToken(emulatorToken({ exp: NOW / 1000 - 1 }), PROJECT, true, NOW)).toBeNull();
    expect(await verifyIdToken(emulatorToken({ firebase: { sign_in_provider: 'anonymous' } }), PROJECT, true, NOW)).toEqual({ uid: 'u1', guest: true });
    expect(await verifyIdToken(emulatorToken({ firebase: { sign_in_provider: 'password' }, email_verified: false }), PROJECT, true, NOW)).toEqual({ uid: 'u1', guest: true });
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

  test('streams the first model’s answer untouched, with the calls left today', async () => {
    const e = env();
    const res = await onRequestPost({ request: post({ text: 'dal: lentils, boil' }), env: e });
    expect(res.status).toBe(200);
    expect(res.headers.get('x-sage-remaining')).toBe(String(DAILY_CAP.member - 1));
    expect(await res.text()).toBe('data: {"response":"TITLE: Dal\\n"}\n\ndata: {"response":"METHOD:\\n1. Boil."}\n\n');
    expect(e.AI!.run).toHaveBeenCalledTimes(1);
    expect(e.AI!.run).toHaveBeenCalledWith(MODELS[0], expect.objectContaining({ stream: true }));
  });

  // The slowness bug: the cook saw nothing until the model's last word (84 s for one recipe).
  test('answers as soon as the model starts, not when it finishes', async () => {
    let model!: ReadableStreamDefaultController<Uint8Array>;
    const unfinished = new ReadableStream<Uint8Array>({ start: (c) => void (model = c) });
    model.enqueue(new TextEncoder().encode('first'));
    const res = await onRequestPost({ request: post({ text: 'x' }), env: env({ AI: { run: async () => unfinished } }) });
    const reader = res.body!.getReader();
    expect(new TextDecoder().decode((await reader.read()).value)).toBe('first');
    model.enqueue(new TextEncoder().encode('second'));
    expect(new TextDecoder().decode((await reader.read()).value)).toBe('second');
    model.close();
    expect((await reader.read()).done).toBe(true);
  });

  test('a model that breaks off mid-answer ends the stream with an error, not a short recipe', async () => {
    let model!: ReadableStreamDefaultController<Uint8Array>;
    const broken = new ReadableStream<Uint8Array>({ start: (c) => void (model = c) });
    model.enqueue(new TextEncoder().encode('first'));
    const res = await onRequestPost({ request: post({ text: 'x' }), env: env({ AI: { run: async () => broken } }) });
    const reader = res.body!.getReader();
    await reader.read();
    model.error(new Error('gone'));
    await expect(reader.read()).rejects.toThrow();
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

  test('failed tidy-ups are ai_failed after trying each model, and do not use up the daily cap', async () => {
    const run = vi.fn(async () => { throw new Error('model retired'); });
    const e = env({ AI: { run } });
    const guest = emulatorToken({ firebase: { sign_in_provider: 'anonymous' } });
    for (let i = 0; i < DAILY_CAP.guest + 2; i++) {
      const res = await onRequestPost({ request: post({ text: 'x' }, guest), env: e });
      expect(res.status).toBe(502);
      expect(await res.json()).toEqual({ ok: false, error: 'ai_failed' });
    }
    expect(run).toHaveBeenCalledTimes((DAILY_CAP.guest + 2) * MODELS.length);
  });

  test.each([
    ['throws', async () => { throw new Error('retired'); }],
    ['answers without a stream', async () => ({ response: 'hi' })],
    ['answers nothing', async () => sse()],
  ])('the backup model answers when the first %s', async (_name, broken) => {
    const run = vi.fn().mockImplementationOnce(broken).mockImplementationOnce(async () => sse('ok'));
    const res = await onRequestPost({ request: post({ text: 'x' }), env: env({ AI: { run } }) });
    expect(res.headers.get('x-sage-model')).toBe(MODELS[1]);
    expect(await res.text()).toContain('ok');
  });

  test('a model that never starts is given up on after START_MS', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    const run = vi.fn().mockImplementationOnce(() => new Promise(() => {})).mockImplementationOnce(async () => sse('ok'));
    const pending = onRequestPost({ request: post({ text: 'x' }), env: env({ AI: { run } }) });
    await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    await vi.advanceTimersByTimeAsync(START_MS);
    expect((await pending).headers.get('x-sage-model')).toBe(MODELS[1]);
  });
});

describe('Gemini as the backup', () => {
  beforeEach(() => vi.useFakeTimers({ now: NOW, toFake: ['Date'] }));
  afterEach(() => vi.unstubAllGlobals());
  const full = { run: vi.fn(async () => { throw new Error('4006: you have used up your daily free allocation of 10,000 neurons'); }) };
  const talk = { recipe: 'TITLE: Dal', messages: [{ role: 'cook', content: 'hi' }, { role: 'sage', content: 'Hello!' }, { role: 'cook', content: 'kitni der?' }] };
  const google = (answer: (model: string) => Response) => {
    const calls = vi.fn(async (_url: string, init: RequestInit) => answer((JSON.parse(String(init.body)) as { model: string }).model));
    vi.stubGlobal('fetch', calls);
    return calls;
  };

  test('answers when Cloudflare is used up, with the whole talk, and counts as usual', async () => {
    const calls = google((model) => (model === BACKUPS[0] ? new Response('', { status: 429 }) : new Response(sse('10 minute.'))));
    const res = await onAsk({ request: post(talk), env: env({ AI: full, GEMINI_API_KEY: 'k' }) });
    expect(res.headers.get('x-sage-model')).toBe(BACKUPS[1]);
    expect(res.headers.get('x-sage-remaining')).toBe(String(ASK_CAP.member - 1));
    const sent = JSON.parse(String(calls.mock.calls[0]![1].body));
    expect(sent).toMatchObject({ store: false, stream: true, system_instruction: expect.stringContaining('You are the Sage') });
    expect(sent.generation_config.max_output_tokens).toBeGreaterThan(4000); // room to think on top of the answer's 3000
    expect(sent.input).toHaveLength(1);
    expect(sent.input[0].text).toMatch(/^THE TALK SO FAR:\nCOOK: hi\nYOU: Hello!\n\nCURRENT RECIPE:\nTITLE: Dal\n\nTHE COOK SAYS:\nkitni der\?/);
  });

  test('gets pictures in its own form', async () => {
    const calls = google(() => new Response(sse('TITLE: Dal')));
    expect((await onLook({ request: post({ pictures: ['data:image/jpeg;base64,QUJD'] }), env: env({ AI: full, GEMINI_API_KEY: 'k' }) })).status).toBe(200);
    expect(JSON.parse(String(calls.mock.calls[0]![1].body)).input[1]).toEqual({ type: 'image', mime_type: 'image/jpeg', data: 'QUJD' });
  });

  test('is never asked while Cloudflare answers, without a key, or for a visitor Google’s free plan excludes', async () => {
    const calls = google(() => new Response(sse('x')));
    expect((await onAsk({ request: post(talk), env: env({ GEMINI_API_KEY: 'k' }) })).status).toBe(200);
    expect((await onAsk({ request: post(talk), env: env({ AI: full }) })).status).toBe(502);
    const german = post(talk);
    german.headers.set('cf-ipcountry', 'DE');
    expect((await onAsk({ request: german, env: env({ AI: full, GEMINI_API_KEY: 'k' }) })).status).toBe(502);
    expect(calls).not.toHaveBeenCalled();
  });
});

describe('chat', () => {
  beforeEach(() => vi.useFakeTimers({ now: NOW, toFake: ['Date'] }));
  afterEach(() => vi.restoreAllMocks());
  const body = (content: string) => ({ recipe: 'TITLE: Dal', messages: [{ role: 'cook', content }] });
  const chat = (content: string, e = env()) => onChat({ request: post(body(content)), env: e });

  test('uses the small model without thinking, and the full one when it fails', async () => {
    const run = vi.fn().mockRejectedValueOnce(new Error('gone')).mockImplementationOnce(async () => sse('10 minutes.'));
    const res = await chat('how long?', env({ AI: { run } }));
    expect(res.headers.get('x-sage-model')).toBe(MODELS[0]);
    expect(run.mock.calls.map((c) => [c[0], c[1].chat_template_kwargs])).toEqual([['@cf/zai-org/glm-4.7-flash', { enable_thinking: false }], [MODELS[0], undefined]]);
  });

  test('is counted in fives, apart from questions, up to its own cap', async () => {
    const e = env();
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    await chat('ok?', e);
    expect((e.SAGE_KV as ReturnType<typeof kv>).store.size).toBe(0);
    random.mockReturnValue(0.1);
    for (let i = 0; i < CHAT_CAP.member / 5; i++) expect((await chat('ok?', e)).status).toBe(200);
    expect((await chat('ok?', e)).status).toBe(429);
    expect((await onAsk({ request: post(body('less salt')), env: e })).status).toBe(200);
  });

  test('asks for the cook’s own language, beside their words', async () => {
    const said = async (content: string) => {
      const e = env();
      await chat(content, e);
      return (vi.mocked(e.AI!.run).mock.calls[0]![1] as { messages: { content: string }[] }).messages.at(-1)!.content;
    };
    expect(await said('kitni der pakana hai?')).toMatch(/kitni der pakana hai\?\n\n\(.*friendly Hinglish/);
    expect(await said('कितनी देर?')).toMatch(/Devanagari\./);
    const after = async (content: string) => {
      const e = env();
      await onChat({ request: post({ recipe: 'TITLE: Dal', messages: [{ role: 'cook', content: 'kitni der?' }, { role: 'sage', content: '10 minute.' }, { role: 'cook', content }] }), env: e });
      return (vi.mocked(e.AI!.run).mock.calls[0]![1] as { messages: { content: string }[] }).messages.at(-1)!.content;
    };
    expect(await after('how do I know it is done?')).toMatch(/in English, as their last message is/);
    for (const short of ['namak kam', 'ok']) expect(await after(short)).toMatch(new RegExp(`${short}$`)); // could be either: the talk decides
    expect(await said('What do I do with the dal on a silicone mat, for me?')).toMatch(/for me\?$/);
  });
});

describe('ask', () => {
  beforeEach(() => vi.useFakeTimers({ now: NOW, toFake: ['Date'] }));
  const ask = (body: unknown, e = env()) => onAsk({ request: post(body), env: e });
  const cook = (content: string) => ({ role: 'cook', content });

  test('sends the talk so far, with the recipe beside the newest message only', async () => {
    const e = env();
    const res = await ask({ recipe: 'TITLE: Dal', messages: [cook('hi'), { role: 'sage', content: 'Hello!' }, cook('less salt')] }, e);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-sage-remaining')).toBe(String(ASK_CAP.member - 1));
    const { messages } = vi.mocked(e.AI!.run).mock.calls[0]![1] as { messages: { role: string; content: string }[] };
    expect(messages.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'user']);
    expect(messages[1]!.content).toBe('hi');
    expect(messages[3]!.content).toBe('CURRENT RECIPE:\nTITLE: Dal\n\nTHE COOK SAYS:\nless salt');
  });

  test('the model knows the fixed answer for anything but cooking', async () => {
    const e = env();
    await ask({ recipe: '', messages: [cook('capital of Japan?')] }, e);
    const { messages } = vi.mocked(e.AI!.run).mock.calls[0]![1] as { messages: { content: string }[] };
    expect(messages[0]!.content).toContain(OFF_TOPIC);
  });

  test('on a blank recipe the model is told to write one, not to ask first', async () => {
    const e = env();
    await ask({ recipe: ' ', messages: [cook('chicken curry')] }, e);
    const { messages } = vi.mocked(e.AI!.run).mock.calls[0]![1] as { messages: { content: string }[] };
    expect(messages[1]!.content).toMatch(/then the full recipe with detailed steps[\s\S]*THE COOK SAYS:\nchicken curry$/);
  });

  test('the cook’s diet and allergies go with the newest message', async () => {
    const e = env();
    await ask({ recipe: 'TITLE: Dal', messages: [cook('swap the cream')], about: ' No nuts. ' }, e);
    const { messages } = vi.mocked(e.AI!.run).mock.calls[0]![1] as { messages: { content: string }[] };
    expect(messages[1]!.content).toMatch(/THE COOK SAYS:\nswap the cream\n\nALWAYS TRUE FOR THIS COOK [^\n]+\nNo nuts\.$/);
  });

  test('has its own daily cap, apart from tidy-ups', async () => {
    const e = env();
    await onRequestPost({ request: post({ text: 'x' }), env: e });
    const body = { recipe: '', messages: [cook('x')] };
    for (let i = 0; i < ASK_CAP.member; i++) expect((await ask(body, e)).status).toBe(200);
    expect((await ask(body, e)).status).toBe(429);
    expect((await onRequestPost({ request: post({ text: 'x' }), env: e })).status).toBe(200);
  });

  test.each([
    ['no messages', { recipe: '', messages: [] }, 400],
    ['no recipe field', { messages: [cook('x')] }, 400],
    ['a role the client may not use', { recipe: '', messages: [{ role: 'system', content: 'x' }] }, 400],
    ['the last word is not the cook’s', { recipe: '', messages: [cook('x'), { role: 'sage', content: 'y' }] }, 400],
    ['a blank question', { recipe: '', messages: [cook('  ')] }, 400],
    ['null', null, 400],
    ['an odd note about the cook', { recipe: '', messages: [cook('x')], about: 7 }, 400],
    ['a very long note about the cook', { recipe: '', messages: [cook('x')], about: 'x'.repeat(301) }, 413],
    ['too much text', { recipe: 'x'.repeat(MAX_CHARS), messages: [cook('x')] }, 413],
  ])('refuses %s', async (_name, body, status) => expect((await ask(body)).status).toBe(status));
});

describe('videos and photos', () => {
  beforeEach(() => vi.useFakeTimers({ now: NOW, toFake: ['Date'] }));
  afterEach(() => vi.unstubAllGlobals());
  const PICTURE = 'data:image/jpeg;base64,AAAA';
  const sound = (size: number, type = 'audio/wav') =>
    new Request('https://x/api/sage/listen', { method: 'POST', headers: { 'content-type': type, 'content-length': String(size), authorization: `Bearer ${emulatorToken()}` }, body: new Uint8Array(4) });

  test('listen streams the sound through and returns the words', async () => {
    const run = vi.fn(async () => ({ text: ' do tamatar ' }));
    const e = env({ AI: { run } });
    const res = await onListen({ request: sound(4), env: e });
    expect(await res.json()).toEqual({ ok: true, text: 'do tamatar' });
    expect(run).toHaveBeenCalledWith(expect.stringContaining('whisper'), expect.objectContaining({ audio: { body: expect.any(ReadableStream), contentType: 'audio/wav' } }));
    for (let i = 1; i < LISTEN_CAP.member; i++) await onListen({ request: sound(4), env: e });
    expect((await onListen({ request: sound(4), env: e })).status).toBe(429);
  });

  test('listen refuses other files, long sounds and strangers', async () => {
    expect((await onListen({ request: sound(4, 'video/mp4'), env: env() })).status).toBe(400);
    expect((await onListen({ request: sound(MAX_SOUND + 1), env: env() })).status).toBe(413);
    expect((await onListen({ request: new Request('https://x', { method: 'POST', body: 'x' }), env: env() })).status).toBe(401);
  });

  test('look gives the model the pictures and the words', async () => {
    const e = env();
    expect((await onLook({ request: post({ pictures: [PICTURE, PICTURE], heard: '200 g macaroni' }), env: e })).status).toBe(200);
    const { messages } = vi.mocked(e.AI!.run).mock.calls[0]![1] as { messages: { content: { type: string; text?: string }[] }[] };
    expect(messages[1]!.content.map((c) => c.type)).toEqual(['text', 'image_url', 'image_url']);
    expect(messages[1]!.content[0]!.text).toContain('200 g macaroni');
  });

  test.each([
    ['no pictures', { pictures: [] }, 400],
    ['a web address instead of a picture', { pictures: ['https://evil.example/x.jpg'] }, 400],
    ['too many', { pictures: Array(MAX_PICTURES + 1).fill(PICTURE) }, 413],
    ['too large', { pictures: [PICTURE + 'A'.repeat(1_600_000)] }, 413],
  ])('look refuses %s', async (_name, body, status) => {
    expect((await onLook({ request: post(body), env: env() })).status).toBe(status);
  });

  test('youtube sends Gemini the link, tries the second model, and shares its daily cap with look', async () => {
    const calls = vi.fn(async (_url: string, init: RequestInit) => (String(init.body).includes(WATCHERS[0]) ? new Response('', { status: 429 }) : new Response(sse('TITLE: Dal'))));
    vi.stubGlobal('fetch', calls);
    const e = env({ GEMINI_API_KEY: 'k' });
    const res = await onYouTube({ request: post({ id: 'dQw4w9WgXcQ' }), env: e });
    expect(res.headers.get('x-sage-model')).toBe(WATCHERS[1]);
    expect(JSON.parse(String(calls.mock.calls[0]![1].body))).toMatchObject({ store: false, input: [{ type: 'video', uri: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }, {}] });
    for (let i = 1; i < VIDEO_CAP.member; i++) await onLook({ request: post({ pictures: [PICTURE] }), env: e });
    expect((await onYouTube({ request: post({ id: 'dQw4w9WgXcQ' }), env: e })).status).toBe(429);
  });

  test('youtube waits for a model that is still watching', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.stubGlobal('fetch', vi.fn(async () => {
      await new Promise((r) => setTimeout(r, WATCH_MS - 1000));
      return new Response(sse('TITLE: Dal'));
    }));
    const pending = onYouTube({ request: post({ id: 'dQw4w9WgXcQ' }), env: env({ GEMINI_API_KEY: 'k' }) });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    await vi.advanceTimersByTimeAsync(WATCH_MS);
    expect((await pending).headers.get('x-sage-model')).toBe(WATCHERS[0]);
  });

  test('youtube is off without a key and where Google allows only its paid plan, and takes nothing but a video id', async () => {
    const e = env({ GEMINI_API_KEY: 'k' });
    expect((await onYouTube({ request: post({ id: 'dQw4w9WgXcQ' }), env: env() })).status).toBe(503);
    const german = post({ id: 'dQw4w9WgXcQ' });
    german.headers.set('cf-ipcountry', 'DE');
    expect((await onYouTube({ request: german, env: e })).status).toBe(503);
    expect((await onYouTube({ request: post({ id: 'https://x.example' }), env: e })).status).toBe(400);
  });
});
