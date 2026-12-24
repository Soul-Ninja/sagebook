import { describe, expect, test } from 'vitest';
import { STARTERS, starterCopy } from '@/data/starters';
import { adaptedFrom, postSnapshot } from './world';

describe('postSnapshot', () => {
  const recipe = { ...starterCopy(STARTERS[0]!, 'r1', 'u1', 'secret-cookbook'), forkedFrom: { recipeId: 'x', authorId: 'y' } };

  test('never copies the cookbook, fork history or private flags', () => {
    const post = postSnapshot({ ...recipe, published: true, deleted: false });
    for (const key of ['cookbookId', 'forkedFrom', 'published', 'deleted']) expect(post).not.toHaveProperty(key);
    expect(JSON.stringify(post)).not.toContain('secret-cookbook');
    expect(post).toMatchObject({ id: 'r1', authorId: 'u1', title: recipe.title, blocks: recipe.blocks });
  });

  test('marks removed optional fields so an update clears them', () => {
    const { riddle: _r, photoUrl: _p, scalingProfile: _s, ...bare } = recipe;
    expect(postSnapshot(bare, 'CLEAR')).toMatchObject({ riddle: 'CLEAR', photoUrl: 'CLEAR', scalingProfile: 'CLEAR' });
  });
});

describe('adaptedFrom', () => {
  test('names the site for linked sources only', () => {
    expect(adaptedFrom({ type: 'url', url: 'https://www.example.com/dal?x=1' })).toEqual({ site: 'example.com', url: 'https://www.example.com/dal?x=1' });
    expect(adaptedFrom({ type: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ' })?.site).toBe('youtu.be');
    expect(adaptedFrom({ type: 'original' })).toBeNull();
  });
});
