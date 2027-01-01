import { describe, expect, test, vi } from 'vitest';
import { STARTERS, starterCopy } from '@/data/starters';
import { postSchema } from '@/schemas/recipe';
import { recipeDraftSchema } from '@/schemas/recipe';
import type { Reply } from '@/types/recipe';
import { adaptedFrom, ago, forkCopy, nextPublish, postSnapshot, threadsOf, thumbUrl } from './world';

describe('postSnapshot', () => {
  const recipe = { ...starterCopy(STARTERS[0]!, 'r1', 'u1', 'secret-cookbook'), forkedFrom: { recipeId: 'x', authorId: 'y' } };

  test('never copies the cookbook or private flags', () => {
    const post = postSnapshot({ ...recipe, published: true, deleted: false });
    for (const key of ['cookbookId', 'published', 'deleted']) expect(post).not.toHaveProperty(key);
    expect(JSON.stringify(post)).not.toContain('secret-cookbook');
    expect(post).toMatchObject({ id: 'r1', authorId: 'u1', title: recipe.title, blocks: recipe.blocks });
  });

  test('marks removed optional fields so an update clears them', () => {
    const { riddle: _r, photoUrl: _p, scalingProfile: _s, ...bare } = recipe;
    expect(postSnapshot(bare, 'CLEAR')).toMatchObject({ riddle: 'CLEAR', photoUrl: 'CLEAR', scalingProfile: 'CLEAR' });
  });
});

describe('postSchema (posts come from strangers)', () => {
  const at = { seconds: 1, nanoseconds: 0 };
  const post = { ...postSnapshot(starterCopy(STARTERS[0]!, 'r1', 'u1', 'c1')), authorName: 'A', publishedAt: at, updatedAt: at, hidden: false };

  test('accepts what publishing writes', () => {
    expect(postSchema.safeParse(post).success).toBe(true);
  });

  test.each([
    ['a block that is not a block', { blocks: ['boo'] }],
    ['an ingredient group without ingredients', { blocks: [{ type: 'ingredient_group', id: 'g', name: 'x' }] }],
    ['a video id that escapes its URL', { blocks: [{ type: 'video_clip', id: 'v', youtubeId: '../evil?x=' }] }],
    ['a javascript: source', { source: { type: 'url', url: 'javascript:alert(1)' } }],
  ])('refuses %s', (_label, over) => {
    expect(postSchema.safeParse({ ...post, ...over }).success).toBe(false);
  });
});

test('forkCopy makes a private, valid recipe that credits the original and nothing else of the post', () => {
  const at = { seconds: 1, nanoseconds: 0 };
  const post = postSchema.parse({ ...postSnapshot(starterCopy(STARTERS[0]!, 'r1', 'ana', 'c1')), forkedFrom: { recipeId: 'older', authorId: 'zoe' }, authorName: 'Ana', publishedAt: at, updatedAt: at, hidden: false });
  const copy = forkCopy(post, 'mine', 'me', 'my-cookbook');
  expect(recipeDraftSchema.safeParse(copy).success).toBe(true); // every step still finds its ingredients
  expect(copy).toMatchObject({ id: 'mine', authorId: 'me', cookbookId: 'my-cookbook', title: post.title, forkedFrom: { recipeId: 'r1', authorId: 'ana' } });
  for (const key of ['authorName', 'authorPhoto', 'publishedAt', 'updatedAt', 'hidden', 'published']) expect(copy).not.toHaveProperty(key);
  expect(copy.blocks[0]!.id).not.toBe(post.blocks[0]!.id);
});

test('nextPublish counts to 20 in a day, then waits for the next one', () => {
  const at = (s: number) => ({ seconds: s, nanoseconds: 0 });
  const used = (count: number) => ({ postId: 'r', at: at(1000), since: at(1000), count });
  const hours = (h: number) => (1000 + h * 3600) * 1000;
  expect(nextPublish(undefined, 0)).toEqual({ count: 1, newWindow: true });
  expect(nextPublish(used(19), hours(1))).toEqual({ count: 20, newWindow: false });
  expect(nextPublish(used(20), hours(23))).toBeNull();
  expect(nextPublish(used(20), hours(25))).toEqual({ count: 1, newWindow: true });
});

test('thumbUrl asks Cloudinary for a smaller copy', () => {
  expect(thumbUrl('https://res.cloudinary.com/demo/image/upload/v1/a.jpg', 900)).toBe('https://res.cloudinary.com/demo/image/upload/c_limit,w_900,q_auto/v1/a.jpg');
});

describe('adaptedFrom', () => {
  test('names the site for linked sources only', () => {
    expect(adaptedFrom({ type: 'url', url: 'https://www.example.com/dal?x=1' })).toEqual({ site: 'example.com', url: 'https://www.example.com/dal?x=1' });
    expect(adaptedFrom({ type: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ' })?.site).toBe('youtu.be');
    expect(adaptedFrom({ type: 'original' })).toBeNull();
  });
});

describe('WORLD_OPEN', () => {
  const openWith = async (env: Record<string, string>) => {
    vi.resetModules();
    vi.stubEnv('DEV', false);
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    const { WORLD_OPEN } = await import('./world');
    vi.unstubAllEnvs();
    return WORLD_OPEN;
  };

  test('the live site stays closed without both the switch and a contact address', async () => {
    expect(await openWith({ VITE_WORLD_OPEN: '', VITE_CONTACT_EMAIL: '' })).toBe(false);
    expect(await openWith({ VITE_WORLD_OPEN: 'true', VITE_CONTACT_EMAIL: '' })).toBe(false);
    expect(await openWith({ VITE_WORLD_OPEN: 'false', VITE_CONTACT_EMAIL: 'hi@example.com' })).toBe(false);
    expect(await openWith({ VITE_WORLD_OPEN: 'true', VITE_CONTACT_EMAIL: 'hi@example.com' })).toBe(true);
  });
});

describe('replies', () => {
  const reply = (id: string, seconds: number, to?: string): Reply => ({ id, authorId: 'a', text: id, createdAt: { seconds, nanoseconds: 0 } as Reply['createdAt'], ...(to && { to }) });
  const shape = (...newestFirst: Reply[]) => threadsOf(newestFirst).map((t) => [t.reply.id, ...t.answers.map((a) => a.id)]);

  test('conversations newest first, answers oldest first, an answer to an answer in the same one', () => {
    expect(shape(reply('d', 4, 'c'), reply('c', 3, 'a'), reply('b', 2), reply('a', 1))).toEqual([['b'], ['a', 'c', 'd']]);
  });
  test('an answer to a deleted reply still shows, and a made-up circle does not hang', () => {
    expect(shape(reply('b', 2, 'gone'))).toEqual([['b']]);
    expect(shape(reply('b', 2, 'a'), reply('a', 1, 'b')).flat().sort()).toEqual(['a', 'b']);
    expect(shape(reply('a', 1, 'a'))).toEqual([['a']]);
  });
  test('ago', () => {
    const now = 1_000_000_000_000;
    expect([5, 60, 7300, 86_400, 2_000_000].map((s) => ago(now / 1000 - s, now))).toEqual(['just now', '1 minute ago', '2 hours ago', 'yesterday', '3 weeks ago']);
  });
});
