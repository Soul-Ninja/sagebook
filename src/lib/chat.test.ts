import { expect, test } from 'vitest';
import { changesBetween, isLink, isTalk, lacksFlame, limitToLift, lineDiff, looksLikeRecipe, parseChat, recipeInDescription, recipeText, servingsAsked, servingsNote, socialPost, stepsWithAmounts, wantsRecipe } from './chat';
import { parseTidy } from './tidy';

const DAL = { title: 'Dal', servings: 4, cookMinutes: 30, riddle: 'Stir it slow,\nwatch it go.', ingredients: ['1 cup dal', 'salt to taste'], steps: ['Rinse.', 'Simmer 30 min.'] };

test('recipeText writes what parseTidy reads', () => {
  expect(parseTidy(recipeText(DAL))).toEqual({ ...DAL, riddle: 'Stir it slow, watch it go.' });
  const full = { ...DAL, riddle: 'Stir.', equipment: 'heavy pan, ladle', tips: ['Salt late.'], swaps: ['ghee: oil'] };
  expect(parseTidy(recipeText(full))).toEqual(full);
  expect(parseTidy('INGREDIENTS:\n- dal\nMETHOD:\n1. Boil.\n**Equipment:**\n- pan\n- ladle\n**Tips:** Salt late.')).toMatchObject({ steps: ['Boil.'], equipment: 'pan, ladle', tips: ['Salt late.'] });
  expect(recipeText({ title: '', ingredients: [], steps: [], servings: 4 })).toBe('');
});

test('parseChat splits the words from the recipe', () => {
  expect(parseChat('Use less chilli.')).toEqual({ reply: 'Use less chilli.', recipe: null });
  expect(parseChat(`Done, milder now.\n\nRECIPE\n${recipeText(DAL)}`)).toMatchObject({ reply: 'Done, milder now.', recipe: { title: 'Dal', steps: DAL.steps } });
  expect(parseChat(`Sure!\n**RECIPE:**\n${recipeText(DAL)}`).recipe?.ingredients).toEqual(DAL.ingredients);
  expect(parseChat(`Sure!\n${recipeText(DAL)}`)).toMatchObject({ reply: 'Sure!', recipe: { title: 'Dal' } }); // forgot the marker
  const untitled = `SERVES: 2\nINGREDIENTS:\n- rice`;
  expect(parseChat(`FRIED RICE FOR TWO: Simple Delight\n\n${untitled}`)).toMatchObject({ reply: '', recipe: { title: 'Fried rice' } });
  for (const words of ['Here you go.', 'Here is your recipe:', 'Sure!', 'OK']) expect(parseChat(`${words}\n${untitled}`)).toMatchObject({ reply: words, recipe: { title: '' } });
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

test('lineDiff shows both versions as one list', () => {
  expect(lineDiff(['a', 'b', 'c'], ['a', 'x', 'c', 'd'])).toEqual([{ text: 'a', kind: 'same' }, { text: 'b', kind: 'out' }, { text: 'x', kind: 'in' }, { text: 'c', kind: 'same' }, { text: 'd', kind: 'in' }]);
  expect(lineDiff(['a', 'b', 'z'], ['A', 'B', 'z']).map((l) => l.text)).toEqual(['a', 'A', 'b', 'B', 'z']);
  expect(lineDiff([], ['a'])).toEqual([{ text: 'a', kind: 'in' }]);
  expect(lineDiff(['a'], [])).toEqual([{ text: 'a', kind: 'out' }]);
});

test.each<[string, number | null]>([
  ['Make it for three people.', 3], ['make it for 3', 3], ['Can you make this recipe for 10 guests?', 10], ['for 6 people', 6], ['scale it to 8 servings', 8], ['double it', 8], ['Halve the recipe please', 2],
  ['make it for 3 and less spicy', null], ['cook it for 30 minutes', null], ['change it to 2 eggs', null], ['make it for 0', null], ['make it for my kids', null], ['make it less spicy', null], ['is it enough for 3?', null],
])('servingsAsked: %s → %s', (text, n) => expect(servingsAsked(text, 4)).toBe(n));

test('stepsWithAmounts finds the steps scaling leaves behind', () => {
  expect(stepsWithAmounts(['Add 2 cups water.', 'Fry 5 minutes.', 'Add ½ tsp salt.', 'Bake at 180 °C.'])).toEqual([1, 3]);
});

test('isLink is one link and nothing else', () => {
  expect(isLink(' https://youtu.be/dQw4w9WgXcQ ')).toBe(true);
  expect(isLink('make this https://youtu.be/dQw4w9WgXcQ')).toBe(false);
  expect(isLink('dal')).toBe(false);
});

test('recipeInDescription keeps the recipe and drops the channel’s links, tags and chapters', () => {
  const text = `Restaurant style paneer butter masala!

Ingredients:
Paneer - 250 gm
Butter - 2 tbsp
3 medium tomatoes

Method: soak the cashews, then blend.

0:00 Intro
01:15 Making the gravy
My knife: https://amzn.to/xyz
Instagram: www.instagram.com/chef
#paneer #recipe`;
  expect(recipeInDescription(text)).toBe('Restaurant style paneer butter masala!\n\nIngredients:\nPaneer - 250 gm\nButter - 2 tbsp\n3 medium tomatoes\n\nMethod: soak the cashews, then blend.');
  expect(recipeInDescription('सामग्री\n500 ग्राम आलू\nनमक')).toContain('आलू');
});

test.each([
  ['only links and thanks', 'Thanks for watching!\nSubscribe: https://youtube.com/@chef\nFull recipe: https://chef.com/dal\n#dal'],
  ['mentions ingredients without amounts', 'All ingredients are easy to find at home.\nLike and share.'],
  ['numbers that are not amounts', 'My 3 best tips after 10 years.\n2 million subscribers!\nCook for 20 minutes.'],
  ['nothing', ''],
])('no recipe in a description: %s', (_name, text) => expect(recipeInDescription(text)).toBe(''));

// Seen live 2026-12-30: the recipe was printed as chat and the draft stayed empty.
const FRIED_RICE = 'SERVES: 2\nPREP: 10\nCOOK: 10\nINGREDIENTS:\n- 2 eggs\n- salt to taste\nMETHOD:\n1. Heat oil.\n2. Add rice.';
test.each([
  ['the title on the marker line', `Here you go.\n\nRECIPE: Egg Fried Rice\n${FRIED_RICE}`, 'Egg Fried Rice'],
  ['the title alone on the next line', `Here you go.\n\nRECIPE\nEgg Fried Rice\n${FRIED_RICE}`, 'Egg Fried Rice'],
  ['"Part 2" and the dish as its own label, seen live', `Here you go.\n\nPart 2:\nEGG FRIED RICE: Egg Fried Rice\n${FRIED_RICE}`, 'Egg Fried Rice'],
  ['a rhyme over two lines and no title, seen live', `Here you go.\n\nPart 2:\nRIDDLE: Rice so fine,\nmakes it shine.\n${FRIED_RICE}`, ''],
  ['no marker and no title', `Here you go.\n\n${FRIED_RICE}`, ''],
  ['no marker, straight to the ingredients', `Here you go.\n\n**INGREDIENTS:**${FRIED_RICE.split('INGREDIENTS:')[1]}`, ''],
])('a recipe is never left in the chat: %s', (_name, answer, title) => {
  const { reply, recipe } = parseChat(answer);
  expect(reply).toBe('Here you go.');
  expect(recipe).toMatchObject({ title, ingredients: ['2 eggs', 'salt to taste'], steps: ['Heat oil.', 'Add rice.'] });
});

test('a made-up number of servings is owned up to', () => {
  expect(servingsNote(undefined, '4')).toBe(" It doesn't say how many it serves, so I put 4.");
  expect(servingsNote(6, '6')).toBe('');
});

test('socialPost knows the site and drops what tracks the sharer', () => {
  expect(socialPost(' https://www.instagram.com/reel/Cx1_a/?igsh=abc123== ')).toEqual({ site: 'Instagram', url: 'https://www.instagram.com/reel/Cx1_a/' });
  expect(socialPost('https://vm.tiktok.com/ZM1/?_t=8x&_r=1')).toEqual({ site: 'TikTok', url: 'https://vm.tiktok.com/ZM1/' });
  expect(socialPost('https://m.facebook.com/watch/?v=42&mibextid=xyz#x')).toEqual({ site: 'Facebook', url: 'https://m.facebook.com/watch/?v=42' });
  expect(socialPost('https://fb.watch/abc/')?.site).toBe('Facebook');
  for (const other of ['https://youtu.be/dQw4w9WgXcQ', 'https://notinstagram.com/p/1', 'https://instagram.com.evil.example/p/1', 'dal', '', 'https://']) expect(socialPost(other)).toBeNull();
});

test('lacksFlame: most stove steps name no flame', () => {
  const live = ['Heat oil: Heat 1 tbsp oil on medium-high flame for 1 minute.', 'Sauté onion: Cook for 3 minutes.', 'Add rice: Stir-fry for 5 minutes.', 'Serve hot.'];
  expect(lacksFlame(live)).toBe(true);
  expect(lacksFlame([live[0]!, 'Fry on high flame for 2 minutes.', live[2]!])).toBe(false);
  expect(lacksFlame(['Add 2 cups cooked rice.', 'Chill overnight.'])).toBe(false);
  expect(lacksFlame(['Cook in the oven for 20 minutes.', 'Simmer over low heat.', 'Boil at 100 °C.'])).toBe(false);
});

test.each<[string, number | null]>([
  ['4 logo ke liye kar do', 4], ['ise char logon ke liye banao', 4], ['bhai 2 log ke liye', 2], ['isko do logo ke liye kar dena', 2], ['double kar do', 8], ['ise aadha kar do', 2],
  ['4 logo ke liye kar do aur teekha kam', null], ['kitne logo ke liye hai', null], ['10 minute ke liye pakao', null],
])('servingsAsked in Hinglish: %s → %s', (text, n) => expect(servingsAsked(text, 4)).toBe(n));

test('the landing page’s buttons are answered without the AI', () => {
  expect(servingsAsked('4 logo ke liye kar do', 2)).toBe(4);
  expect(servingsAsked('Halve it', 4)).toBe(2);
  expect(servingsAsked('Halve it', 1)).toBeNull(); // SageDemo says so instead
});

test.each([
  'kitni der pakana hai?', 'kitni der pakana hai', 'is it done?', 'can I add cream?', 'kya isme pyaaz dal sakte hain', 'kaise pata chalega ki pak gaya', 'why is my rice sticky', 'thanks!', 'namaste', 'batao kaunsa tel sahi rahega', 'what if I use less oil?',
])('talk: %s', (t) => expect(isTalk(t)).toBe(true));

test.each([
  'make it less spicy', 'can you add cream?', 'could you please remove the onion?', 'less salt', 'pyaaz hata do', 'kya tum isme cream daal doge?', 'thoda kam teekha chahiye', 'haan kar do', 'yes', 'paneer ki recipe batao', 'Add the flame level to every step.', 'please double it?',
])('an order, or unclear: %s', (t) => expect(isTalk(t)).toBe(false));

test('wantsRecipe: the small model hands the message on', () => {
  for (const a of ['RECIPE', '**RECIPE**\n', 'RECIPE.', 'Sure.\nRECIPE\nTITLE: Dal\nINGREDIENTS:\n- dal']) expect(wantsRecipe(a)).toBe(true);
  for (const a of ['The recipe is fine.', '10 minute, low flame par.']) expect(wantsRecipe(a)).toBe(false);
});

test('limitToLift: a guest may sign in, an unconfirmed account may confirm, a member gets neither', () => {
  expect(limitToLift({ isAnonymous: true, emailVerified: false })?.join).toBe('account');
  expect(limitToLift({ isAnonymous: false, emailVerified: false })?.join).toBe('confirm');
  expect(limitToLift({ isAnonymous: false, emailVerified: true })).toBeNull();
});
