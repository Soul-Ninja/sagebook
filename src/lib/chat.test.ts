import { expect, test } from 'vitest';
import { changesBetween, looksLikeRecipe, parseChat, recipeText } from './chat';
import { parseTidy } from './tidy';

const DAL = { title: 'Dal', servings: 4, cookMinutes: 30, riddle: 'Stir it slow,\nwatch it go.', ingredients: ['1 cup dal', 'salt to taste'], steps: ['Rinse.', 'Simmer 30 min.'] };

test('recipeText writes what parseTidy reads', () => {
  expect(parseTidy(recipeText(DAL))).toEqual({ ...DAL, riddle: 'Stir it slow, watch it go.' });
  expect(recipeText({ title: '', ingredients: [], steps: [], servings: 4 })).toBe('');
});

test('parseChat splits the words from the recipe', () => {
  expect(parseChat('Use less chilli.')).toEqual({ reply: 'Use less chilli.', recipe: null });
  expect(parseChat(`Done, milder now.\n\nRECIPE\n${recipeText(DAL)}`)).toMatchObject({ reply: 'Done, milder now.', recipe: { title: 'Dal', steps: DAL.steps } });
  expect(parseChat(`Sure!\n**RECIPE:**\n${recipeText(DAL)}`).recipe?.ingredients).toEqual(DAL.ingredients);
  expect(parseChat(`Sure!\n${recipeText(DAL)}`)).toMatchObject({ reply: 'Sure!', recipe: { title: 'Dal' } }); // forgot the marker
  expect(parseChat('This recipe is lovely.\nRecipe books agree.').recipe).toBeNull();
});

test('the marker never flashes up as the Sage’s words', () => {
  const full = `Done.\nRECIPE\nTITLE: Dal\nINGREDIENTS:\n- 1 cup dal`;
  for (let i = 5; i <= full.length; i++) expect(parseChat(full.slice(0, i)).reply).toBe('Done.');
});

test('looksLikeRecipe tells a paste from a message', () => {
  expect(looksLikeRecipe('Dal\n1 cup dal\nsalt\nBoil it.')).toBe(true);
  expect(looksLikeRecipe('Masala chai: 2 cups water, 1 cup milk, 2 tsp tea. '.repeat(7))).toBe(true);
  expect(looksLikeRecipe('Make it less spicy please')).toBe(false);
  expect(looksLikeRecipe('I would like something warm and comforting. '.repeat(9))).toBe(false);
});

test('changesBetween names lines in and out', () => {
  expect(changesBetween(DAL, { ...DAL, servings: 2, ingredients: ['1 cup dal', '1 tsp salt'], steps: ['Rinse.', 'Simmer 20 min.', 'Serve.'] })).toEqual({ added: ['1 tsp salt'], removed: ['salt to taste'], steps: 2, servings: 2 });
  expect(changesBetween(DAL, DAL)).toEqual({ added: [], removed: [], steps: 0 });
});
