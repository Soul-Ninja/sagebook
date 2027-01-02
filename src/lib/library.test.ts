import { describe, expect, test } from 'vitest';
import { ANY, fromRow, fullRecipe, isCopyOf, libraryCopy, libraryHref, mixed, readFilters, recipeHref, searchLibrary, type IndexRow, type LibraryRecipe } from './library';
import { dietOf, findIdeas, ideaAsked, ideaToWrite, sameIdea } from './ideas';
import { afterIdeas, changesFor, mealNow, openers } from './suggestions';
import { totalMinutes } from './home';
import type { Recipe } from '@/types/recipe';

const row = (id: number, title: string, over: Partial<{ serves: number; minutes: number; flags: number; level: number; course: string; cuisine: string; foods: string; photo: string }> = {}): LibraryRecipe => {
  const o = { serves: 4, minutes: 20, flags: 0, level: 1, course: 'main', cuisine: '', foods: 'salt', photo: '', ...over };
  return fromRow([id, title, o.serves, o.minutes, o.flags, o.level, o.course, o.cuisine, o.foods, o.photo] satisfies IndexRow);
};
const MATAR = row(1, 'Matar Paneer', { cuisine: 'Indian', foods: 'fresh paneer|green peas|green chilies', flags: 6, minutes: 40 });
const PIE = row(2, 'Peach Pie', { course: 'dessert', foods: 'peaches|flour|eggs', flags: 2, minutes: 60 });
const PEAS = row(3, 'Minted Green Peas', { course: 'side', foods: 'peas|mint', flags: 7, minutes: 10 });
const EGGPLANT = row(4, 'Baked Eggplant', { foods: 'eggplant|garlic', flags: 6, minutes: 0 });
const ROAST = row(5, 'Roast Chicken', { serves: 8, foods: 'whole chicken|lemon', flags: 4, level: 2, minutes: 90 });
const BROTH = row(6, 'Potato Soup', { course: 'soup', foods: 'potatoes|chicken broth', flags: 4 });
const all = [MATAR, PIE, PEAS, EGGPLANT, ROAST, BROTH];
const find = (f: Partial<typeof ANY>) => searchLibrary(all, { ...ANY, ...f }).map((r) => r.recipe.title);

describe('searchLibrary', () => {
  test('by dish, ingredient, place, and what people here call it', () => {
    expect(find({ query: 'paneer' })).toEqual(['Matar Paneer']);
    expect(find({ query: 'brinjal' })).toEqual(['Baked Eggplant']);
    expect(find({ query: 'indian' })).toEqual(['Matar Paneer']);
    expect(find({ query: 'chicken lemon' })).toEqual(['Roast Chicken']);
    expect(find({ query: 'nothing at all' })).toEqual([]);
  });
  test('a half-typed word finds something, a whole one never finds a longer one', () => {
    expect(find({ query: 'pane' })).toEqual(['Matar Paneer']);
    expect(find({ query: 'peas' })).toEqual(['Minted Green Peas', 'Matar Paneer']); // the name before the ingredient; no peaches
  });
  test('filters add up, and an unknown time is never quick', () => {
    expect(find({ minutes: 30 })).toEqual(['Minted Green Peas', 'Potato Soup']);
    expect(find({ noMeat: true, noEgg: true, course: 'main' })).toEqual(['Matar Paneer', 'Baked Eggplant']);
    expect(find({ level: 2 })).toEqual(['Roast Chicken']);
  });
  test('filters survive the trip through the address', () => {
    const f = { ...ANY, query: 'dal & rice', cuisine: 'Mexican & Tex-Mex', minutes: 30, noEgg: true };
    expect(readFilters(new URL(libraryHref(f), 'http://x').searchParams)).toEqual(f);
    expect(libraryHref(ANY)).toBe('/discover');
  });
  test('the daily order keeps every recipe', () => {
    expect(mixed(all, 3).map((r) => r.recipe.id).sort()).toEqual(all.map((r) => r.recipe.id).sort());
  });
});

test('a library recipe opens whole, keeps its source, and a copy is known again', () => {
  const full = fullRecipe(MATAR, { tagline: 'Peas and paneer.', prep: 10, groups: [['', '250 g paneer', '1 cup peas']], steps: ['Simmer for 10 minutes.'], tips: ['Good with rice.'] });
  expect(full).toMatchObject({ riddle: 'Peas and paneer.', prepMinutes: 10, cookMinutes: 30, canonicalIds: ['paneer'] });
  expect(full.blocks[1]).toMatchObject({ type: 'step', timerSeconds: 600 });
  const copy = libraryCopy({ ...full, photoUrl: 'https://upload.wikimedia.org/x.jpg' }, 'mine', 'u', 'cb');
  expect(copy).toMatchObject({ id: 'mine', authorId: 'u', source: full.source });
  expect(copy).not.toHaveProperty('photoUrl');
  expect(isCopyOf(full)(copy as Recipe)).toBe(true);
  expect(totalMinutes(PEAS.recipe)).toEqual({ minutes: 10, about: true });
  expect([recipeHref(full.id), recipeHref('starter-x'), recipeHref('abc')]).toEqual(['/explore/library-1', '/explore/starter-x', '/r/abc']);
});

describe('open questions', () => {
  const ideas = (q: string, own: Recipe[] = []) => findIdeas(all, ideaAsked(q)!, own).map((f) => f.recipe.title);
  test('the library answers what it can judge', () => {
    expect(ideas('What should I cook for dinner?')).toEqual(['Matar Paneer', 'Baked Eggplant', 'Roast Chicken', 'Potato Soup']);
    expect(ideas('I want something spicy today')).toEqual(['Matar Paneer']);
    expect(ideas('Give me a high-protein dinner idea')).toEqual(['Matar Paneer', 'Roast Chicken']); // broth is not chicken
    expect(ideas('What should I cook for a birthday dinner?')).toEqual(['Roast Chicken']);
    expect(ideas("Suggest something that doesn't take more than 30 minutes")).toEqual(['Potato Soup']);
    expect(ideas('kuch teekha batao raat ke liye')).toEqual(['Matar Paneer']);
    expect(ideas('show me some indian recipes')).toEqual(['Matar Paneer']);
  });
  test('everything else goes to the Sage', () => {
    for (const q of ['Suggest something healthy for dinner', 'Chicken curry for 2', 'Make a cake', 'What can I use instead of cream?', 'Give this more protein', 'Make it easy', 'Find my quick recipes', 'Is this spicy?', 'Dinner without onion', 'What can I make for dinner for 2']) expect(ideaAsked(q), q).toBeNull();
  });
  test('follow-ups turn the last question', () => {
    const last = ideaAsked('What should I cook for dinner?')!;
    expect(sameIdea('Show me others', last)).toBe(last);
    expect(sameIdea('Something quicker', last)?.filters.minutes).toBe(30);
    expect(sameIdea('Without meat', last)?.filters.noMeat).toBe(true);
    expect(sameIdea('Make it vegan', last)).toBeNull();
    expect(findIdeas(all, last, [], new Set([MATAR.recipe.id]))[0]!.recipe.title).toBe('Baked Eggplant');
    expect(ideaToWrite(sameIdea('quicker', last)!)).toBe('Write a recipe for quick dinner.');
  });
  test('what the cook already saves comes first', () => {
    const own = [{ title: 'Chicken curry', canonicalIds: ['chicken', 'onion'] } as Recipe];
    expect(ideas('Ideas for dinner please', own)[0]).toBe('Roast Chicken');
  });
  test('an allergy the library cannot check keeps it out', () => {
    expect(dietOf('Vegetarian, Eggless, Less oil')).toEqual({ noMeat: true, noEgg: true });
    expect(dietOf('')).toEqual({});
    expect(dietOf('vegetarian, allergic to peanuts')).toBeNull();
  });
});

describe('suggestions', () => {
  const at = (hour: number, day = 5) => new Date(2027, 0, day, hour); // the 5th is a Tuesday
  const open = (over: Partial<Parameters<typeof openers>[0]> = {}) => openers({ now: at(19), recipes: [], about: '', asked: [], ...over });
  test('follow the clock', () => {
    expect(open({ now: at(8) })[0]).toBe('What can I make for breakfast today?');
    expect(open()[0]).toBe('Give me some ideas for dinner');
    expect(mealNow(16)).toEqual({ title: 'For an evening snack', course: 'snack' });
  });
  test('use foods asked about, then foods saved, then what most kitchens have', () => {
    expect(open({ asked: ['paneer and peas'] })[1]).toBe('What can I make with paneer and peas?');
    expect(open({ recipes: [{ canonicalIds: ['lentils'] } as Recipe] })[1]).toBe('What can I make with lentils?');
    expect(open()[1]).toMatch(/^What can I make with \w+/);
  });
  test('each leads to an answer without AI, every day and hour', () => {
    for (let day = 1; day <= 21; day++) for (const hour of [3, 8, 12, 16, 20]) for (const q of open({ now: at(hour, day) })) if (!q.startsWith('What can I make with')) expect(ideaAsked(q), q).not.toBeNull();
  });
  test('after ideas and on a recipe', () => {
    expect(afterIdeas({ course: [], filters: { minutes: 30 }, words: '' })).toEqual(['Show me others', 'Without meat']);
    expect(changesFor({ title: 'Apple Pie', ingredients: ['6 apples'], servings: 8, steps: 4 })).toEqual(['Make it for 2', 'Make it less sweet', 'What goes well with this?', 'Find similar recipes']);
    expect(changesFor({ title: 'Dal', ingredients: ['2 green chillies'], servings: 4, steps: 9, swap: 'ghee' })).toEqual(['Make it for 8', 'Make it less spicy', 'What can I use instead of ghee?', 'Make it easier to prepare', 'Find similar recipes']);
  });
});
