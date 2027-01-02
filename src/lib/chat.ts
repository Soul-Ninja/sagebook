// The Sage's chat (functions/api/sage/ask.ts): what is sent, and how the answer is read while it is being written.
import type { SageError } from '../../functions/lib/sage';
import { toUnit } from '@/engine/units';
import { parseTidy, type TidiedRecipe } from './tidy';

/** A recipe in the plain format the Sage reads and writes; the opposite of parseTidy. */
export function recipeText(r: TidiedRecipe): string {
  if (!r.title && !r.ingredients.length && !r.steps.length) return '';
  const flat = (s: string) => s.replace(/\s+/g, ' ');
  return [
    r.title && `TITLE: ${r.title}`,
    r.servings && `SERVES: ${r.servings}`,
    r.prepMinutes && `PREP: ${r.prepMinutes}`,
    r.cookMinutes && `COOK: ${r.cookMinutes}`,
    r.riddle && `RIDDLE: ${flat(r.riddle)}`,
    'INGREDIENTS:',
    ...r.ingredients.map((l) => `- ${flat(l)}`),
    'METHOD:',
    ...r.steps.map((l, i) => `${i + 1}. ${flat(l)}`),
    r.equipment && `EQUIPMENT: ${flat(r.equipment)}`,
    ...(r.tips?.length ? ['TIPS:', ...r.tips.map((l) => `- ${flat(l)}`)] : []),
    ...(r.swaps?.length ? ['SWAPS:', ...r.swaps.map((l) => `- ${flat(l)}`)] : []),
  ].filter(Boolean).join('\n');
}

/** The Sage's words, and the rewritten recipe when there is one. Works on a half-written answer. */
export function parseChat(answer: string): { reply: string; recipe: TidiedRecipe | null } {
  // Models forget the marker, or put the title on its line: any heading of the format starts the recipe.
  const cut = answer.search(/^[\s*#]*(?:RECIPE[\s*]*(?::.*)?$|Part 2[\s*]*:?[\s*]*$|(?:TITLE|SERVES|RIDDLE|INGREDIENTS|Ingredients)[\s*]*:)/m);
  let reply = cut < 0 ? answer : answer.slice(0, cut);
  if (cut < 0) {
    // The marker arrives letter by letter: hold back a last line that may turn into it.
    const last = reply.slice(reply.lastIndexOf('\n') + 1).replace(/[\s*#]/g, '');
    if (last && ['RECIPE', 'Part2:', 'TITLE:', 'SERVES:', 'RIDDLE:', 'INGREDIENTS:', 'Ingredients:'].some((h) => h.startsWith(last))) reply = reply.slice(0, reply.lastIndexOf('\n') + 1);
  }
  reply = reply.replace(/\*\*|^#+\s*/gm, '').replace(/^\s*part 1\W+/i, '').trim();
  const recipe = cut < 0 ? null : parseTidy(answer.slice(cut));
  // "FRIED RICE FOR TWO: Simple Delight" and no title (seen live): the dish's name stood where the words belong.
  const name = recipe && !recipe.title && reply.match(/^(\p{Lu}[\p{Lu}\s'&-]{3,}?)(?:\s+FOR\s+(?:\d+|ONE|TWO|THREE|FOUR|SIX|EIGHT))?(?::[^.!?\n]*)?$/u)?.[1];
  return name ? { reply: '', recipe: { ...recipe, title: name[0]! + name.slice(1).toLowerCase() } } : { reply, recipe };
}

/** A pasted recipe rather than a message: it goes to the tidy-up, which never adds anything of its own. */
export function looksLikeRecipe(text: string): boolean {
  const lines = text.split('\n').filter((l) => l.trim());
  return lines.length >= 4 || (text.length > 300 && (text.match(/\d/g)?.length ?? 0) >= 4);
}

/** The whole message is one web link. */
export const isLink = (text: string) => /^https?:\/\/\S+$/i.test(text.trim());

const SOCIAL: [RegExp, string][] = [[/(?:^|\.)(?:instagram\.com|instagr\.am)$/, 'Instagram'], [/(?:^|\.)(?:facebook\.com|fb\.com|fb\.watch)$/, 'Facebook'], [/(?:^|\.)tiktok\.com$/, 'TikTok']];
/** What Facebook needs to find a post; everything else after the "?" tracks who shared the link. */
const POST_PARAMS = ['v', 'story_fbid', 'fbid', 'id'];

/** A post on a site that shows its captions only to people signed in, and its link without tracking. Null for any other link. */
export function socialPost(link: string): { site: string; url: string } | null {
  if (!isLink(link) || !URL.canParse(link.trim())) return null;
  const u = new URL(link.trim());
  const site = SOCIAL.find(([host]) => host.test(u.hostname))?.[1];
  if (!site) return null;
  for (const k of [...u.searchParams.keys()]) if (site !== 'Facebook' || !POST_PARAMS.includes(k)) u.searchParams.delete(k);
  u.hash = '';
  return { site, url: u.href };
}

const AMOUNT = /(?:\d|[½¼¾⅓⅔])\s*(?:(?:g|gms?|grams?|kg|ml|l|litres?|liters?|cups?|tbsps?|tsps?|tablespoons?|teaspoons?|cloves?|pinch(?:es)?|oz|lbs?|pcs?|pieces?|small|medium|large|inch)\b|ग्राम|किलो|कप|चम्मच|मिली)/i;
const HEADING = /\bingredients?\b|सामग्री/i;

/**
 * The recipe part of a video description, or '' when there is none: most only hold links and thanks. Drops links,
 * hashtags and chapter times, so the Sage reads less.
 */
export function recipeInDescription(description: string): string {
  const lines = description.split(/\r?\n/).map((l) => l.trim()).filter((l) => !/https?:\/\/|www\./i.test(l) && !/^(?:#\S+\s*)+$/.test(l) && !/^\W*\d{1,2}:\d{2}/.test(l));
  const amounts = lines.filter((l) => AMOUNT.test(l)).length;
  if (amounts < 3 && !(amounts && lines.some((l) => HEADING.test(l)))) return '';
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Recipes need a number of servings; when the source gives none, the cook is told that it's a guess. */
export const servingsNote = (stated: number | undefined, used: string): string => (stated ? '' : ` It doesn't say how many it serves, so I put ${used}.`);

/** What changed between two versions, for the line under the Sage's answer. */
export function changesBetween(before: TidiedRecipe, after: TidiedRecipe): { added: string[]; removed: string[]; steps: number; servings?: number; notes?: true } {
  const missing = (from: string[], other: string[]) => {
    const seen = new Set(other.map((l) => l.trim().toLowerCase()));
    return from.filter((l) => !seen.has(l.trim().toLowerCase()));
  };
  return {
    added: missing(after.ingredients, before.ingredients),
    removed: missing(before.ingredients, after.ingredients),
    steps: Math.max(missing(after.steps, before.steps).length, missing(before.steps, after.steps).length),
    ...(after.servings !== before.servings && after.servings ? { servings: after.servings } : {}),
    ...(JSON.stringify([before.equipment, before.tips, before.swaps]) !== JSON.stringify([after.equipment, after.tips, after.swaps]) ? { notes: true } : {}),
  };
}

/** Two versions of a list as one: lines kept, taken out and new, in reading order; a line and its rewrite stand together. */
export function lineDiff(was: string[], is: string[]): { text: string; kind: 'same' | 'out' | 'in' }[] {
  const kept = was.map(() => is.map(() => 0));
  const at = (i: number, j: number) => kept[i]?.[j] ?? 0;
  for (let i = was.length - 1; i >= 0; i--) for (let j = is.length - 1; j >= 0; j--) kept[i]![j] = was[i] === is[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
  const out: ReturnType<typeof lineDiff> = [];
  let [i, j] = [0, 0]; // walks the longest common subsequence
  while (i < was.length || j < is.length) {
    // Neither line is kept: the old one, then the one that takes its place.
    if (i < was.length && j < is.length && was[i] !== is[j] && at(i, j) === at(i + 1, j + 1)) out.push({ text: was[i++]!, kind: 'out' }, { text: is[j++]!, kind: 'in' });
    else if (i < was.length && was[i] === is[j]) out.push({ text: is[j++]!, kind: 'same' }), i++;
    else if (i < was.length && (j >= is.length || at(i + 1, j) >= at(i, j + 1))) out.push({ text: was[i++]!, kind: 'out' });
    else out.push({ text: is[j++]!, kind: 'in' });
  }
  return out;
}

const ORDER = /^(?:please |can you |could you |will you |would you )?(?:make|add|remove|use|put|swap|replace|change|write|rewrite|give|scale|double|halve|cut|turn|convert|update|fix|leave|take)(?!\p{L})|(?<!\p{L})(?:can|could|will|would) you (?:please )?(?:make|add|remove|use|put|swap|replace|change|write|rewrite|give|scale|cut|turn|convert|update|fix)(?!\p{L})|(?<!\p{L})(?:recipe (?:do|de|batao|bana\p{L}*|likh\p{L}*|chahiye)|(?:kar|bana|daa?l|hata|nikaa?l|badal|likh|rakh) ?(?:do|de|dena|doge|dogi)|karo|banao|daa?lo|hatao|nikaa?lo|badlo|likho)(?!\p{L})/iu;
const TALK = /\?\s*$|^(?:what|why|how|when|which|where|who|is|are|does|do|did|can i|could i|should|will|would|hi|hello|hey|thanks|thank you|ok|okay|nice|great|namaste|shukriya|dhanyavaad|acch?a)(?!\p{L})|(?<!\p{L})(?:kya|kyu|kyun|kaise|kitn[aie]|kab|kaun|k(?:au|o)ns[ai]|sakt[aei])(?!\p{L})/iu;

/** Plain talk about the recipe, not an order to write or change it: the small model can take it. In doubt, it is an order. */
export const isTalk = (text: string): boolean => text.length <= 400 && !ORDER.test(text.trim()) && TALK.test(text.trim());

/** What the small model answers when the cook wants the recipe written or changed after all. */
export const wantsRecipe = (answer: string): boolean => /^\W*RECIPE\W*$/.test(answer) || parseChat(answer).recipe !== null;

const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const TIMES: Record<string, number> = { halve: 0.5, double: 2, triple: 3 };
const WHO = '(?:people|persons?|servings?|portions?|guests?|adults?)';
const RESIZE = new RegExp(`^(?:(?:make|scale|change|adjust)(?: (?:it|this|(?:the|this) recipe))?(?: (?:up|down))? )?(?:(?:for|to serve|serve) (\\d+|${NUMBERS.join('|')})(?: ${WHO})?|to (\\d+|${NUMBERS.join('|')}) ${WHO})$`);

const HINDI_NUMBERS = ['ek', 'do', 'teen', 'cha{1,2}r', 'pa{1,2}nch', 'ch{1,2}ah|ch{1,2}eh?', 'saat', 'aath', 'nau', 'das'];
const THIS = '(?:(?:is[ek]o?|isse|ise|yeh?|recipe)(?: ko)? )?';
const DO_IT = '(?:(?:kar|bana) ?(?:do|de|dena)|karo|banao|chahiye)';
const RESIZE_HI = new RegExp(`^${THIS}(\\d+|${HINDI_NUMBERS.join('|')}) (?:log|logo|logon|bando|bandon|people) (?:ke|k) (?:liye|lie)(?: ${DO_IT})?$`);
const TIMES_HI = new RegExp(`^${THIS}(half|aa?dha|double|dugna|triple) ${DO_IT}$`);

/** The servings a plain "make it for three" or "double it" asks for. Null for anything more, which needs the AI. */
export function servingsAsked(text: string, now: number): number | null {
  const t = text.trim().toLowerCase().replace(/[.!?]+$/, '').replace(/^(?:please|can you|could you)\s+/, '').replace(/\s+please$/, '').replace(/^(?:bhai|yaar|ab)\s+/, '').replace(/\s+(?:bhai|yaar)$/, '');
  const times = TIMES[t.match(/^(halve|double|triple)(?: (?:it|this|(?:the|this) recipe))?$/)?.[1] ?? ''] ?? { h: 0.5, a: 0.5, d: 2, t: 3 }[t.match(TIMES_HI)?.[1]?.[0] ?? ''];
  const m = t.match(RESIZE) ?? t.match(RESIZE_HI);
  const said = m?.[1] ?? m?.[2] ?? '';
  const n = times ? now * times : NUMBERS.indexOf(said) + 1 || HINDI_NUMBERS.findIndex((w) => new RegExp(`^(?:${w})$`).test(said)) + 1 || Number(said);
  return n >= 1 && n <= 200 ? n : null;
}

/** Numbers (from 1) of the steps that name an amount, like "add 2 cups water": scaling the ingredients leaves those behind. */
export const stepsWithAmounts = (steps: string[]): number[] =>
  steps.flatMap((s, i) => ([...s.matchAll(/[\d½¼¾⅓⅔]\s*([a-z]+)/gi)].some((m) => toUnit(m[1]!)) ? i + 1 : []));

const ON_STOVE = /(?<!\p{L})(?:(?:stir|deep|shallow)[- ]?)?(?:fry|frying|saut[eé](?:ing)?|cook|boil|simmer|sear|toast|heat|scramble|caramelise|caramelize)(?!\p{L})/iu;
const FLAME = /\b(?:low|medium|high|gentle)\b[\w\s-]{0,20}\b(?:flame|heat)\b|°|\b(?:oven|microwave|cooker|air fryer|flame off|off the heat)\b/i;

/** Most of the steps on the stove leave out the flame level. */
export function lacksFlame(steps: string[]): boolean {
  const stove = steps.filter((s) => ON_STOVE.test(s));
  return stove.filter((s) => !FLAME.test(s)).length > stove.length / 2;
}

const ERRORS: Record<SageError | 'unreachable', string> = {
  bad_request: "The Sage couldn't read that. Try writing it another way.",
  too_long: 'That is too long for the Sage. Send just the part that matters.',
  unauthorized: 'The Sage could not confirm who you are. Reload the page and try again.',
  limit: "You've used up today's Sage. It's back tomorrow; common swaps and searching your cookbook still work, and you can edit the recipe by hand.",
  not_configured: "The Sage isn't switched on for this site yet. You can write the recipe by hand.",
  ai_failed: "The Sage couldn't answer that. Try again, or write it another way.",
  unreachable: "Couldn't reach the Sage. Check your connection and try again.",
};

/** A limit that signing in, or confirming the email, lifts: the server counts an unconfirmed address as a guest. Null for a member. */
export function limitToLift(user: { isAnonymous: boolean; emailVerified: boolean }): { join: 'account' | 'confirm'; text: string } | null {
  if (user.isAnonymous) return { join: 'account', text: "That's today's guest limit." };
  return user.emailVerified ? null : { join: 'confirm', text: 'Confirm your email to ask more today.' };
}

export const sageErrorMessage = (e: SageError | 'unreachable') => ERRORS[e];
