// The Sage's chat (functions/api/sage/ask.ts): what is sent, and how the answer is read while it is being written.
import type { SageError } from '../../functions/lib/sage';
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
  ].filter(Boolean).join('\n');
}

/** The Sage's words, and the rewritten recipe when there is one. Works on a half-written answer. */
export function parseChat(answer: string): { reply: string; recipe: TidiedRecipe | null } {
  // Models forget the marker, or put the title on its line: any heading of the format starts the recipe.
  const cut = answer.search(/^[\s*#]*(?:RECIPE[\s*]*(?::.*)?$|(?:TITLE|SERVES|INGREDIENTS|Ingredients)[\s*]*:)/m);
  let reply = cut < 0 ? answer : answer.slice(0, cut);
  if (cut < 0) {
    // The marker arrives letter by letter: hold back a last line that may turn into it.
    const last = reply.slice(reply.lastIndexOf('\n') + 1).replace(/[\s*#]/g, '');
    if (last && ['RECIPE', 'TITLE:', 'SERVES:', 'INGREDIENTS:', 'Ingredients:'].some((h) => h.startsWith(last))) reply = reply.slice(0, reply.lastIndexOf('\n') + 1);
  }
  return {
    reply: reply.replace(/\*\*|^#+\s*/gm, '').replace(/^\s*part 1\W+/i, '').trim(),
    recipe: cut < 0 ? null : parseTidy(answer.slice(cut)),
  };
}

/** A pasted recipe rather than a message: it goes to the tidy-up, which never adds anything of its own. */
export function looksLikeRecipe(text: string): boolean {
  const lines = text.split('\n').filter((l) => l.trim());
  return lines.length >= 4 || (text.length > 300 && (text.match(/\d/g)?.length ?? 0) >= 4);
}

/** The whole message is one web link. */
export const isLink = (text: string) => /^https?:\/\/\S+$/i.test(text.trim());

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

/** What changed between two versions, for the line under the Sage's answer. */
export function changesBetween(before: TidiedRecipe, after: TidiedRecipe): { added: string[]; removed: string[]; steps: number; servings?: number } {
  const missing = (from: string[], other: string[]) => {
    const seen = new Set(other.map((l) => l.trim().toLowerCase()));
    return from.filter((l) => !seen.has(l.trim().toLowerCase()));
  };
  return {
    added: missing(after.ingredients, before.ingredients),
    removed: missing(before.ingredients, after.ingredients),
    steps: Math.max(missing(after.steps, before.steps).length, missing(before.steps, after.steps).length),
    ...(after.servings !== before.servings && after.servings ? { servings: after.servings } : {}),
  };
}

const ERRORS: Record<SageError | 'unreachable', string> = {
  bad_request: "The Sage couldn't read that. Try writing it another way.",
  too_long: 'That is too long for the Sage. Send just the part that matters.',
  unauthorized: 'The Sage could not confirm who you are. Reload the page and try again.',
  limit: "You've used up today's Sage. It's back tomorrow; common swaps still work, and you can edit the recipe by hand.",
  not_configured: "The Sage isn't switched on for this site yet. You can write the recipe by hand.",
  ai_failed: "The Sage couldn't answer that. Try again, or write it another way.",
  unreachable: "Couldn't reach the Sage. Check your connection and try again.",
};
export const sageErrorMessage = (e: SageError | 'unreachable') => ERRORS[e];
