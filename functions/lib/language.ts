// The cook may write Hinglish (Hindi in English letters) or Hindi. Used by the Sage's endpoints and by the app itself.

// Only words that mean nothing in an English cooking question: "do", "me", "mat" and "dal" are left out on purpose.
const HINGLISH = /(?<!\p{L})(?:hai|hain|kya|kyu|kyun|kaise|kais[ai]|kitn[aie]|kab|kaun|k(?:au|o)ns[ai]|nahi|nahin|nhi|ke liye|ki jagah|ke badle|aur|thod[aie]|zyada|jyada|chahiye|isme|ismein|isko|mein|bhai|yaar|haan|acch?a|theek|batao|banao|bana ?do|kar ?do|karo|daa?lo|daa?l ?do|hata ?do|hatao|sakt[aei]|log[oa]n?|shukriya|dhanyavaad|namaste)(?!\p{L})/iu;
const HINDI = /\p{Script=Devanagari}/u;

export const isHinglish = (text: string) => HINGLISH.test(text) && !HINDI.test(text);

/** Goes right after the cook's words, where the model heeds it most. '' for English. */
export function languageNote(text: string): string {
  const how = HINDI.test(text) ? 'simple Hindi in Devanagari' : isHinglish(text) ? 'friendly Hinglish like theirs: everyday Hindi in English letters, never Devanagari' : '';
  return how && `\n\n(Write what you say to the cook in ${how}. Cooking terms can stay English. A written recipe stays in English.)`;
}
