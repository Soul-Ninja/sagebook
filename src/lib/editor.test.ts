import { describe, expect, test } from 'vitest';
import type { Recipe } from '@/types/recipe';
import {
  allEditorIngredients,
  applyChat,
  applyImport,
  applyTidy,
  emptyDraft,
  importErrorMessage,
  fromRecipe,
  ingredientFromLine,
  insertBlock,
  lineOf,
  moveBlock,
  parseClock,
  parseYouTubeId,
  qtyText,
  removeBlock,
  removeIngredient,
  setIngredientLine,
  scaleDraft,
  setScaleMode,
  toggleStepIngredient,
  toRecipeDraft,
  toTidied,
  updateBlock,
  validateDraft,
  type EditorDraft,
} from './editor';

const draft = (): EditorDraft => ({ ...emptyDraft('r1', 'u1', 'cb1'), title: 'Dal' });

describe('ingredient lines', () => {
  test('a second amount and a soaking note survive', () => {
    const line = '2 cups rice (500 g), washed and soaked for 45 minutes';
    expect(ingredientFromLine(line)).toMatchObject({ line, qty: 2, unit: 'cup' });
    expect(JSON.stringify(ingredientFromLine(line))).toMatch(/"name":"rice/);
  });
  test('parse live and take dictionary defaults', () => {
    const i = ingredientFromLine('1 tsp salt');
    expect(i).toMatchObject({ qty: 1, unit: 'tsp', name: 'salt', canonicalId: 'salt', scaleMode: 'dampened' });
  });

  test('a manual mode override survives retyping the line', () => {
    let d = setIngredientLine(draft(), 0, 0, '1 tsp salt');
    d = setScaleMode(d, 0, 0, 'fixed');
    d = setIngredientLine(d, 0, 0, '2 tsp salt');
    const i = (d.blocks[0] as Extract<EditorDraft['blocks'][number], { type: 'ingredient_group' }>).ingredients[0]!;
    expect(i).toMatchObject({ qty: 2, scaleMode: 'fixed', modeTouched: true });
  });

  test('stored amounts round-trip exactly (no display rounding)', () => {
    expect([qtyText(1.5), qtyText(1 / 3), qtyText(23), qtyText(0.125), qtyText(2.37)]).toEqual(['1½', '⅓', '23', '⅛', '2.37']);
    expect(lineOf({ id: 'x', qty: null, unit: null, name: 'salt to taste', scaleMode: 'dampened' })).toBe('salt to taste');
    expect(lineOf({ id: 'x', qty: 3, unit: 'cup', name: 'milk', scaleMode: 'linear' })).toBe('3 cups milk');
  });
});

describe('block operations', () => {
  test('a new recipe starts with an Ingredients group and a step', () => {
    expect(draft().blocks.map((b) => b.type)).toEqual(['ingredient_group', 'step']);
  });

  test('insert, move and remove', () => {
    let d = insertBlock(draft(), 'note', 1);
    expect(d.blocks.map((b) => b.type)).toEqual(['ingredient_group', 'note', 'step']);
    d = moveBlock(d, 2, -1);
    expect(d.blocks.map((b) => b.type)).toEqual(['ingredient_group', 'step', 'note']);
    expect(moveBlock(d, 0, -1)).toBe(d); // can't move past the top
    d = removeBlock(d, 2);
    expect(d.blocks.map((b) => b.type)).toEqual(['ingredient_group', 'step']);
  });

  test('deleting an ingredient or its group removes it from steps that used it', () => {
    let d = setIngredientLine(draft(), 0, 0, '1 cup rice');
    const riceId = (d.blocks[0] as { ingredients: { id: string }[] }).ingredients[0]!.id;
    d = toggleStepIngredient(d, 1, riceId);
    expect((d.blocks[1] as { ingredientIds: string[] }).ingredientIds).toEqual([riceId]);
    expect((removeIngredient(d, 0, 0).blocks[1] as { ingredientIds: string[] }).ingredientIds).toEqual([]);
    expect((removeBlock(d, 0).blocks[0] as { ingredientIds: string[] }).ingredientIds).toEqual([]);
  });
});

describe('save', () => {
  test('blank rows and blank steps are dropped, not errors', () => {
    const result = validateDraft(draft());
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.recipe.blocks).toEqual([{ type: 'ingredient_group', id: expect.any(String), name: 'Ingredients', ingredients: [] }]);
  });

  test('canonicalIds are derived from the ingredients', () => {
    let d = setIngredientLine(draft(), 0, 0, '3 cloves garlic');
    d = { ...d, blocks: [...d.blocks.slice(0, 1), ...insertBlock(d, 'step').blocks.slice(1)] };
    expect(toRecipeDraft(d).recipe.canonicalIds).toEqual(['garlic']);
  });

  test('errors point at the editor block even after blanks were dropped', () => {
    let d = insertBlock(draft(), 'note', 0); // blank note at 0 (dropped)
    d = insertBlock(d, 'video_clip'); // index 3
    d = updateBlock(d, 3, { url: 'https://example.com/not-youtube' });
    const result = validateDraft({ ...d, title: '' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toContainEqual({ at: 'title', message: 'Title: Required' });
      expect(result.errors.map((e) => e.at)).toContain('block:3');
    }
  });

  test('a missing amount is "to taste", but a line with no name is an error on that row', () => {
    let d = setIngredientLine(draft(), 0, 0, 'salt');
    expect(validateDraft(d).ok).toBe(true);
    d = setIngredientLine(d, 0, 0, '2'); // an amount with no ingredient name
    const result = validateDraft(d);
    expect(!result.ok && result.errors[0]!.at).toBe('block:0:ingredient:0');
  });

  test('typed numbers are validated, never silently turned into 0', () => {
    const result = validateDraft({ ...draft(), baseServings: '' });
    expect(!result.ok && result.errors[0]!.at).toBe('baseServings');
  });

  test('a saved recipe opens in the editor and saves back unchanged', () => {
    const recipe: Recipe = {
      id: 'r1',
      cookbookId: 'cb1',
      authorId: 'u1',
      title: 'Dal',
      baseServings: 4,
      prepMinutes: 10,
      cookMinutes: 30,
      makeAheadHours: 2,
      holdsWell: true,
      source: { type: 'url', url: 'https://example.com/dal' },
      canonicalIds: ['salt'],
      scalingProfile: { heat: 1.25 },
      updatedAt: { seconds: 1, nanoseconds: 0 },
      blocks: [
        {
          type: 'ingredient_group',
          id: 'g',
          name: 'Main',
          ingredients: [{ id: 'i1', qty: 1 / 3, unit: 'cup', name: 'salt', canonicalId: 'salt', scaleMode: 'fixed' }],
        },
        { type: 'step', id: 's', text: 'Stir', ingredientIds: ['i1'], timerSeconds: 90 },
        { type: 'video_clip', id: 'v', youtubeId: 'dQw4w9WgXcQ', startTime: 75, endTime: 130 },
        { type: 'taste_tip', id: 't', text: 'More lemon' },
      ],
    };
    const result = validateDraft(fromRecipe(recipe));
    expect(result.ok).toBe(true);
    const { updatedAt: _ignored, ...expected } = recipe;
    if (result.ok) expect(result.recipe).toEqual(expected);
  });
});

describe('parsers', () => {
  test.each([
    ['dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?t=42', 'dQw4w9WgXcQ'],
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=x', 'dQw4w9WgXcQ'],
    ['https://youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://example.com/watch?v=short', ''],
    ['', ''],
  ])('youtube id: %s', (input, id) => {
    expect(parseYouTubeId(input)).toBe(id);
  });

  test.each([
    ['1:30', 90],
    ['90', 90],
    ['0:05', 5],
    ['', undefined],
  ])('clock: %j → %s', (input, seconds) => {
    expect(parseClock(input)).toBe(seconds);
  });

  test('nonsense time is NaN so the schema reports it', () => {
    expect(parseClock('1m30')).toBeNaN();
  });
});

describe('Sage tidy-up', () => {
  const tidied = { title: 'Garlic dal', servings: 4, ingredients: ['1 cup red lentils', '6 garlic cloves'], steps: ['Boil.', 'Fry the garlic.'], riddle: 'Stir it slow.' };

  test('fills the draft like an import and takes the riddle when the cook has none', () => {
    const d = applyTidy(draft(), tidied);
    expect(d).toMatchObject({ title: 'Garlic dal', baseServings: '4', riddle: 'Stir it slow.' });
    expect(d.blocks.map((b) => b.type)).toEqual(['ingredient_group', 'step', 'step']);
  });

  test("keeps a riddle the cook already wrote", () => {
    expect(applyTidy({ ...draft(), riddle: 'Mine.' }, tidied).riddle).toBe('Mine.');
  });
});

describe('import', () => {
  const page = {
    ok: true as const,
    source: { type: 'url' as const, url: 'https://example.com/dal' },
    recipe: { title: 'Tadka dal', servings: 6, cookMinutes: 40, ingredients: ['1 cup toor dal', '1 tsp salt'], steps: ['Rinse.', 'Simmer.'] },
  };

  test('a recipe page replaces the draft content, parsing every line', () => {
    const before = { ...draft(), prepMinutes: '15', makeAheadHours: '2', holdsWell: true };
    const d = applyImport(before, page);
    expect(d).toMatchObject({ title: 'Tadka dal', baseServings: '6', prepMinutes: '15', cookMinutes: '40', sourceUrl: 'https://example.com/dal' });
    expect(d).toMatchObject({ cookbookId: 'cb1', makeAheadHours: '2', holdsWell: true });
    expect(d.blocks.map((b) => b.type)).toEqual(['ingredient_group', 'step', 'step']);
    const group = d.blocks[0];
    expect(group?.type === 'ingredient_group' && group.ingredients[1]).toMatchObject({ line: '1 tsp salt', qty: 1, unit: 'tsp', canonicalId: 'salt' });
    expect(validateDraft(d).ok).toBe(true);
  });

  test('a YouTube import adds the clip at its start time and leaves blanks to type in', () => {
    const d = applyImport(draft(), {
      ok: true,
      source: { type: 'youtube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', startTime: 65 },
      video: { youtubeId: 'dQw4w9WgXcQ', title: 'Easy dal', thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg' },
    });
    expect(d.title).toBe('Easy dal');
    expect(d.blocks[0]).toMatchObject({ type: 'video_clip', url: 'https://youtu.be/dQw4w9WgXcQ', start: '1:05' });
    expect(d.blocks.map((b) => b.type)).toEqual(['video_clip', 'ingredient_group', 'step']);
    expect(toRecipeDraft(d).recipe.source).toEqual({ type: 'youtube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
  });

  test('an untitled video keeps the typed title', () => {
    const d = applyImport(draft(), { ok: true, source: { type: 'youtube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }, video: { youtubeId: 'dQw4w9WgXcQ', thumbnailUrl: 'x' } });
    expect(d.title).toBe('Dal');
  });

  test('error messages point to typing it in', () => {
    expect(importErrorMessage('no_recipe')).toBe("Couldn't find a recipe on that page. Paste the recipe's text here instead; the link is saved as its source.");
    expect(importErrorMessage('fetch_failed', 403)).toContain('(error 403)');
    expect(importErrorMessage('bad_url')).toBe("That isn't a web link. Paste the recipe's text here instead.");
  });
});

describe('applyChat', () => {
  const start = () => {
    let d = applyChat(emptyDraft('r', 'u', 'c'), { title: 'Curry', servings: 2, ingredients: ['500 g chicken', '1 cup cream', '2 onions'], steps: ['Fry the onions.', 'Add cream and simmer 10 min.'] });
    const [chicken, cream] = allEditorIngredients(d);
    d = { ...d, makeAheadHours: '3', blocks: [...d.blocks, { type: 'note', id: 'n', text: 'Family favourite' }] };
    const at = d.blocks.findIndex((b) => b.type === 'step');
    d = updateBlock(d, at + 1, { ingredientIds: [chicken!.id, cream!.id], timerSeconds: 600 });
    return setScaleMode(d, 0, 0, 'fixed');
  };

  test('fills a blank draft and keeps the link an import left behind', () => {
    const d = applyChat({ ...emptyDraft('r', 'u', 'c'), sourceUrl: 'https://x.y' }, { title: 'Dal', ingredients: ['1 cup dal'], steps: ['Boil.'] });
    expect(d).toMatchObject({ title: 'Dal', sourceUrl: 'https://x.y' });
    expect(toTidied(d)).toMatchObject({ ingredients: ['1 cup dal'], steps: ['Boil.'] });
  });

  test('a swap changes only its own lines; everything else about the recipe stays', () => {
    const before = start();
    const after = applyChat(before, { title: 'Curry', ingredients: ['500 g chicken', '1 cup coconut milk', '3 onions'], steps: ['Fry the onions.', 'Add coconut milk and simmer 10 min.'] });
    expect(toTidied(after)).toMatchObject({ servings: 2, ingredients: ['500 g chicken', '1 cup coconut milk', '3 onions'], steps: ['Fry the onions.', 'Add coconut milk and simmer 10 min.'] });
    const [was, is] = [allEditorIngredients(before), allEditorIngredients(after)];
    expect(is[0]).toBe(was[0]); // chicken, with the cook's scaling choice
    expect(is[2]!.id).toBe(was[2]!.id); // same ingredient, new amount
    expect(is[1]!.id).not.toBe(was[1]!.id);
    const steps = after.blocks.filter((b) => b.type === 'step');
    expect(steps[1]).toEqual({ type: 'step', id: before.blocks[2]!.id, text: 'Add coconut milk and simmer 10 min.', ingredientIds: [was[0]!.id, is[1]!.id], timerSeconds: 600 }); // the cook's link stays, cream's goes, the new words bring their own
    expect(after.blocks.at(-1)).toMatchObject({ type: 'note', text: 'Family favourite' });
    expect(after.makeAheadHours).toBe('3');
    expect(validateDraft(after).ok).toBe(true);
  });

  test('ingredients stay in their own groups, new ones join the line above', () => {
    let d = start();
    d = insertBlock(d, 'ingredient_group', 1);
    d = setIngredientLine(d, 1, 0, '1 tsp cumin');
    const after = applyChat(d, { title: '', ingredients: ['500 g chicken', '1 tsp cumin', '1 bay leaf'], steps: [] });
    const groups = after.blocks.flatMap((b) => (b.type === 'ingredient_group' ? [b.ingredients.map((i) => i.line)] : []));
    expect(groups).toEqual([['500 g chicken'], ['1 tsp cumin', '1 bay leaf']]);
    expect(toTidied(after).steps).toHaveLength(2); // an answer without a method does not empty it
    expect(after.title).toBe('Curry');
  });

  test('the riddle follows the Sage, and stays when the answer has none', () => {
    const d = { ...start(), riddle: 'Chicken and spice' };
    const r = { title: '', ingredients: [], steps: [] };
    expect(applyChat(d, { ...r, riddle: 'Peas so nice' }).riddle).toBe('Peas so nice');
    expect(applyChat(d, r).riddle).toBe('Chicken and spice');
  });

  test('new steps come with timers and ingredient links for Cooking Mode', () => {
    const d = applyChat(emptyDraft('r', 'u', 'c'), { title: 'Dal', ingredients: ['1 cup dal', '1 tsp salt'], steps: ['Rinse the dal.', 'Simmer 20 minutes with the salt.'] });
    const [dal, salt] = allEditorIngredients(d);
    expect(d.blocks.filter((b) => b.type === 'step')).toMatchObject([{ ingredientIds: [dal!.id] }, { ingredientIds: [salt!.id], timerSeconds: 1200 }]);
    expect(d.blocks[1]).not.toHaveProperty('timerSeconds');
  });

  test('equipment, tips and swaps become notes, come back the same, and stay when an answer leaves them out', () => {
    const notes = { equipment: 'heavy pan, blender', tips: ['Rest it 5 min.'], swaps: ['cream: coconut milk', 'ghee: oil'] };
    const r = { title: 'Curry', ingredients: ['500 g chicken'], steps: ['Fry.'], ...notes };
    const d = applyChat(emptyDraft('r', 'u', 'c'), r);
    expect(d.blocks.map((b) => b.type)).toEqual(['note', 'ingredient_group', 'step', 'taste_tip', 'note']);
    expect(toTidied(d)).toMatchObject(notes);
    expect(validateDraft(d).ok).toBe(true);
    const own: EditorDraft = { ...d, blocks: [...d.blocks, { type: 'note', id: 'n', text: 'Family favourite' }] };
    expect(applyChat(own, { title: '', ingredients: [], steps: [] }).blocks).toEqual(own.blocks);
    const after = applyChat(own, { title: '', ingredients: [], steps: [], tips: ['Rest it 5 min.', 'Add lime.'], swaps: ['cream: yogurt'] });
    expect(toTidied(after)).toMatchObject({ equipment: notes.equipment, tips: ['Rest it 5 min.', 'Add lime.'], swaps: ['cream: yogurt'] });
    expect(after.blocks.at(-1)).toMatchObject({ text: 'Family favourite' });
  });

  test('scaleDraft uses the scaler, and each line reads as what is stored', () => {
    const d = scaleDraft(applyChat(emptyDraft('r', 'u', 'c'), { title: 'Curry', servings: 2, ingredients: ['500 g chicken', '1 tsp salt', '1 onion', 'coriander to serve'], steps: ['Fry.'] }), 6);
    expect(d.baseServings).toBe('6');
    const rows = allEditorIngredients(d);
    expect(rows.map((i) => i.line)).toEqual(['1500 g chicken', '1¾ tsp salt', '3 onion', 'coriander to serve']);
    expect(rows[1]).toMatchObject({ qty: 1.75, scaleMode: 'dampened' });
    expect(validateDraft(d).ok).toBe(true);
  });

  test('more or fewer steps than before', () => {
    const d = start();
    expect(toTidied(applyChat(d, { title: '', ingredients: [], steps: ['Marinate.', 'Fry the onions.', 'Serve.'] })).steps).toEqual(['Marinate.', 'Fry the onions.', 'Serve.']);
    const fewer = applyChat(d, { title: '', ingredients: [], steps: ['Serve.'] });
    expect(toTidied(fewer)).toMatchObject({ steps: ['Serve.'], ingredients: ['500 g chicken', '1 cup cream', '2 onions'] });
    expect(fewer.blocks.at(-1)).toMatchObject({ type: 'note' });
  });
});
