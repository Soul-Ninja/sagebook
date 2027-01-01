import { SUBSTITUTES, type Substitute } from '@/data/substitutes';
import { normalizeName } from '@/engine/canonical';

const INDEX = SUBSTITUTES.flatMap((e) => e.names.map((name) => ({ name, words: normalizeName(name).join(' '), swaps: e.swaps }))).sort((a, b) => b.words.length - a.words.length);

/** The entry whose longest name appears in the text. */
export function swapsIn(text: string): { name: string; swaps: Substitute[] } | null {
  const words = ` ${normalizeName(text.replace(/[,(]/g, ' ')).join(' ')} `;
  return INDEX.find((e) => words.includes(` ${e.words} `)) ?? null;
}

const ASKS = [
  /\b(?:instead of|in place of|(?:substitutes?|alternatives?|replacements?|swap) (?:for|to|of)|out of|don'?t have(?: any)?|do not have(?: any)?|ran out of|(?:can i|how (?:do|can) i|what can i) (?:replace|substitute|swap))\s+(.+)/i,
  /^(.+?)\s+(?:substitutes?|alternatives?|replacements?)\W*$/i,
  // Hinglish: "cream ki jagah kya dalu?", "dahi nahi hai"
  /^(.+?)\s+k[iea]?\s+(?:jaga?h|jagha|badle)(?:\s+(?:me|mein|par|pe))?\s+kya(?:\s+(?:use|daa?l\w*|sakt[aei]|hai|hain|hu|hun|hoon|kar\w*|le|lu|lun))*\W*$/i,
  /^(?:mere\s+paas\s+|ghar\s+(?:me|mein|par|pe)\s+)?(.+?)\s+(?:(?:nahi|nahin|nhi)\s+(?:hai|hain|h)|khatam(?:\s+ho\s+ga?yi?a?)?(?:\s+hai)?)\W*$/i,
];

/**
 * A plain "what can I use instead of cream?" that the built-in list can answer. Null for anything more: an order to
 * change the recipe ("use yogurt instead of cream"), a longer thought, or an ingredient the list doesn't know.
 */
export function substitutesFor(question: string): { name: string; swaps: Substitute[] } | null {
  const q = question.trim().replace(/’/g, "'");
  if (q.length > 80 || /\n/.test(q) || /^(?:please\s+)?(?:use|add|put|swap|replace|change|make|remove|write|give|can i use)\b/i.test(q)) return null;
  const asked = ASKS.map((re) => q.match(re)?.[1]).find(Boolean);
  if (!asked || asked.split(/\s+/).length > 5 || /\b(?:with|and|or|but|if|because)\b/i.test(asked)) return null; // it adds a condition
  return swapsIn(asked);
}
