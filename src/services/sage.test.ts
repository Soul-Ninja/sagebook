import { afterEach, expect, test, vi } from 'vitest';

vi.mock('@/services/firebase', () => ({ auth: { currentUser: null } }));
import { writeRecipe } from './sage';

afterEach(() => vi.unstubAllGlobals());
const answerWith = (res: Response) => vi.stubGlobal('fetch', vi.fn(async () => res));

test('reads an answer cut at any byte, reporting the recipe as it grows', async () => {
  const bytes = new TextEncoder().encode(['TITLE: Dal ½\n', 'INGREDIENTS:\n- ½ cup dal\n', 'METHOD:\n1. Boil.'].map((t) => `data: ${JSON.stringify({ response: t })}\n\n`).join('') + 'data: [DONE]\n\n');
  const body = new ReadableStream({ start(c) { for (const b of bytes) c.enqueue(Uint8Array.of(b)); c.close(); } });
  answerWith(new Response(body, { headers: { 'x-sage-remaining': '4' } }));
  const seen = vi.fn();
  expect(await writeRecipe('tidy', { text: 'x' }, seen)).toEqual({ ok: true, remaining: 4, recipe: { title: 'Dal ½', ingredients: ['½ cup dal'], steps: ['Boil.'] } });
  expect(seen).toHaveBeenNthCalledWith(1, { title: 'Dal ½', ingredients: ['½ cup dal'], steps: [] });
});

test('server errors, non-recipes and broken connections', async () => {
  answerWith(Response.json({ ok: false, error: 'limit' }, { status: 429 }));
  expect(await writeRecipe('tidy', { text: 'x' })).toEqual({ ok: false, error: 'limit' });
  answerWith(new Response('data: {"response":"NOT A RECIPE"}\n\n'));
  expect(await writeRecipe('tidy', { text: 'x' })).toEqual({ ok: false, error: 'ai_failed' });
  answerWith(new Response(new ReadableStream({ pull: (c) => c.error(new Error('gone')) })));
  expect(await writeRecipe('tidy', { text: 'x' })).toEqual({ ok: false, error: 'unreachable' });
});
