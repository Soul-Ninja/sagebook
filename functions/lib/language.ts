// The cook may write Hinglish (Hindi in English letters) or Hindi. Used by the Sage's endpoints and by the app itself.

// Only words that mean nothing in an English cooking question: "do", "me", "mat" and "dal" are left out on purpose.
const HINGLISH = /(?<!\p{L})(?:hai|hain|kya|kyu|kyun|kaise|kais[ai]|kitn[aie]|kab|kaun|k(?:au|o)ns[ai]|nahi|nahin|nhi|ke liye|ki jagah|ke badle|aur|thod[aie]|zyada|jyada|chahiye|isme|ismein|isko|mein|bhai|yaar|haan|acch?a|theek|batao|banao|bana ?do|kar ?do|karo|daa?lo|daa?l ?do|hata ?do|hatao|sakt[aei]|log[oa]n?|shukriya|dhanyavaad|namaste)(?!\p{L})/iu;
// Small words of an English sentence. Without one ("namak kam", "ok") the language stays as the talk has it.
const ENGLISH = /\b(?:the|is|are|am|was|it|its|this|that|how|what|why|when|which|should|would|could|can|does|my|with|without|for|make|please|i)\b/i;
const HINDI = /\p{Script=Devanagari}/u;

export const isHinglish = (text: string) => HINGLISH.test(text) && !HINDI.test(text);

/** Goes right after the cook's words, where the model heeds it most. '' for English, unless the talk before it was Hindi or Hinglish. */
export function languageNote(text: string, earlier: string[] = []): string {
  const how = HINDI.test(text) ? 'simple Hindi in Devanagari' : isHinglish(text) ? 'friendly Hinglish like theirs: everyday Hindi in English letters, never Devanagari'
    : ENGLISH.test(text) && earlier.some((t) => HINDI.test(t) || isHinglish(t)) ? 'English, as their last message is' : '';
  return how && `\n\n(Write what you say to the cook in ${how}. Cooking terms can stay English. A written recipe stays in English.)`;
}
