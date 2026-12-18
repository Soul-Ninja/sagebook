import { describe, expect, it } from 'vitest';
import { clothFor, CLOTHS, feedCloths, isStarter, starterById, starterCopy, STARTERS } from '@/data/starters';
import { recipeDraftSchema } from '@/schemas/recipe';

describe('starter recipes', () => {
  it('are valid recipes once copied into a cookbook', () => {
    for (const r of STARTERS) {
      const copy = starterCopy(r, 'new-id', 'uid-1', 'uid-1-default');
      expect(recipeDraftSchema.safeParse(copy).success, r.title).toBe(true);
    }
  });

  it('parse their amounts (no ingredient lost its quantity)', () => {
    for (const r of STARTERS) {
      for (const b of r.blocks) {
        if (b.type !== 'ingredient_group') continue;
        for (const i of b.ingredients) expect(i.qty, `${r.title}: ${i.name}`).not.toBeNull();
      }
    }
  });

  it('copy with fresh ids, owned by the cook, keeping step links', () => {
    const r = STARTERS[0]!;
    const copy = starterCopy(r, 'new-id', 'uid-1', 'cb');
    expect(copy).toMatchObject({ id: 'new-id', authorId: 'uid-1', cookbookId: 'cb', title: r.title });
    const oldIds = new Set(r.blocks.map((b) => b.id));
    expect(copy.blocks.some((b) => oldIds.has(b.id))).toBe(false);
    expect('updatedAt' in copy).toBe(false);
  });

  it('find by id and give every recipe a jacket colour', () => {
    expect(starterById(STARTERS[1]!.id)).toBe(STARTERS[1]);
    expect(starterById('nope')).toBeNull();
    expect(isStarter(STARTERS[0]!.id)).toBe(true);
    expect(isStarter('abc')).toBe(false);
    expect(CLOTHS).toContain(clothFor({ id: 'any-recipe-id', title: 'Soup' }));
    expect(clothFor({ id: 'x', title: '' })).toBe(clothFor({ id: 'x', title: '' }));
  });

  it('keep a saved starter in its colour and never repeat a neighbour', () => {
    const r = STARTERS[0]!;
    expect(clothFor({ id: 'saved-copy', title: r.title })).toBe(clothFor(r));
    const same = [{ id: 'a', title: 'x' }, { id: 'a', title: 'x' }, { id: 'a', title: 'x' }];
    const c = feedCloths(same);
    expect(c[0]).not.toBe(c[1]);
    expect(c[1]).not.toBe(c[2]);
  });
});
