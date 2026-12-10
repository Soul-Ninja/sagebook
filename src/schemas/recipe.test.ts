import { describe, expect, test } from 'vitest';
import type { Recipe } from '../types/recipe';
import { blockSchema, ingredientSchema, parseBackup, recipeDraftSchema, recipeSchema } from './recipe';

const recipe = (overrides: Partial<Recipe> = {}): Recipe => ({
  id: 'r1',
  cookbookId: 'c1',
  authorId: 'u1',
  title: 'Dal',
  baseServings: 4,
  prepMinutes: 10,
  cookMinutes: 30,
  makeAheadHours: 0,
  holdsWell: true,
  source: { type: 'original' },
  blocks: [
    { type: 'ingredient_group', id: 'g1', name: 'Main', ingredients: [
      { id: 'i1', qty: 1, unit: 'cup', name: 'toor dal', canonicalId: 'toor-dal', scaleMode: 'linear' },
    ] },
    { type: 'step', id: 's1', text: 'Rinse the dal', ingredientIds: ['i1'], timerSeconds: 60 },
  ],
  canonicalIds: ['toor-dal'],
  updatedAt: { seconds: 1, nanoseconds: 0 },
  ...overrides,
});

const backup = (recipes: unknown[]) => ({
  version: 1,
  exportedAt: '2026-12-10T00:00:00Z',
  user: { uid: 'u1', displayName: null, email: null, photoURL: null, isAnonymous: true, createdAt: { seconds: 1, nanoseconds: 0 } },
  cookbooks: [],
  recipes,
  events: [],
});

describe('recipeSchema', () => {
  test('accepts a valid recipe unchanged', () => {
    expect(recipeSchema.parse(recipe())).toEqual(recipe());
  });

  test('rejects a step referencing an unknown ingredient, at the right path', () => {
    const r = recipe();
    r.blocks[1] = { type: 'step', id: 's1', text: 'Stir', ingredientIds: ['nope'] };
    const res = recipeSchema.safeParse(r);
    expect(res.success).toBe(false);
    expect(res.error?.issues[0]?.path).toEqual(['blocks', 1, 'ingredientIds', 0]);
  });

  test('rejects a blank title', () => {
    expect(recipeSchema.safeParse(recipe({ title: '   ' })).success).toBe(false);
  });

  test('stored recipes need updatedAt; editor drafts do not', () => {
    const { updatedAt: _omit, ...draft } = recipe();
    expect(recipeSchema.safeParse(draft).success).toBe(false);
    expect(recipeDraftSchema.safeParse(draft).success).toBe(true);
  });

  test('photoUrl must be a Cloudinary upload', () => {
    expect(recipeSchema.safeParse(recipe({ photoUrl: 'https://res.cloudinary.com/demo/image/upload/x.jpg' })).success).toBe(true);
    expect(recipeSchema.safeParse(recipe({ photoUrl: 'https://evil.example/x.jpg' })).success).toBe(false);
  });
});

describe('ingredientSchema', () => {
  const base = { id: 'i', qty: 1, unit: 'tsp', name: 'salt', scaleMode: 'dampened' } as const;

  test.each([
    ['scaleConvergence', 0],
    ['scaleExponent', 1.5],
    ['qty', -1],
  ])('rejects %s = %s', (key, value) => {
    expect(ingredientSchema.safeParse({ ...base, [key]: value }).success).toBe(false);
  });

  test('allows "to taste" (qty null)', () => {
    expect(ingredientSchema.safeParse({ ...base, qty: null }).success).toBe(true);
  });
});

describe('blockSchema', () => {
  test('video clip end must follow start', () => {
    const clip = { type: 'video_clip', id: 'v', youtubeId: 'dQw4w9WgXcQ', startTime: 30, endTime: 10 };
    expect(blockSchema.safeParse(clip).success).toBe(false);
    expect(blockSchema.safeParse({ ...clip, endTime: 40 }).success).toBe(true);
  });
});

describe('parseBackup', () => {
  test('round-trips an export through JSON', () => {
    const res = parseBackup(JSON.stringify(backup([recipe()])));
    expect(res.success).toBe(true);
  });

  test('reports non-JSON input', () => {
    const res = parseBackup('{not json');
    expect(res.success).toBe(false);
    expect(res.error?.issues[0]?.message).toBe('File is not valid JSON');
  });

  test('rejects a backup containing an invalid recipe', () => {
    expect(parseBackup(JSON.stringify(backup([{ ...recipe(), baseServings: 0 }]))).success).toBe(false);
  });

  test('rejects an unknown backup version', () => {
    expect(parseBackup(JSON.stringify({ ...backup([]), version: 2 })).success).toBe(false);
  });
});
