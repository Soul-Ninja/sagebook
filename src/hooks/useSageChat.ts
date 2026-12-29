import { useEffect, useRef, useState } from 'react';
import type { Substitute } from '@/data/substitutes';
import { changesBetween, isLink, looksLikeRecipe, parseChat, recipeInDescription, recipeText, sageErrorMessage } from '@/lib/chat';
import { applyChat, applyImport, importErrorMessage, toTidied, type EditorDraft } from '@/lib/editor';
import { substitutesFor } from '@/lib/substitutes';
import type { TidiedRecipe } from '@/lib/tidy';
import { importFromLink } from '@/services/importer';
import { getPrefs } from '@/services/prefs';
import { askSage, tidyRecipe } from '@/services/sage';

export interface ChatMessage {
  id: number;
  who: 'cook' | 'sage';
  text: string;
  /** From the built-in list: ingredient → what to use instead. */
  swaps?: { name: string; swaps: Substitute[] };
  change?: ReturnType<typeof changesBetween> & { before: EditorDraft; after: string; first: boolean };
  /** The question to send again after a failure. */
  retry?: string;
}

/** Enough to follow the talk; the recipe itself is always sent in full. */
const TURNS = 8;
const TURN_CHARS = 1500;

/** No ingredients and no steps yet; a title or a video may already be there. */
export const isEmpty = (r: TidiedRecipe) => !r.ingredients.length && !r.steps.length;

/**
 * The talk with the Sage about one draft. Changes go straight into the draft (never the saved recipe), each with an Undo.
 * shortcut: the talk lives in memory, so a reload keeps the recipe but not the messages; store it if cooks miss it.
 */
export function useSageChat(draft: EditorDraft, update: (change: (d: EditorDraft) => EditorDraft) => void) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [saying, setSaying] = useState('');
  const [live, setLive] = useState<TidiedRecipe | null>(null);
  const [remaining, setRemaining] = useState<number>();
  const stop = useRef<AbortController>(null);
  const nextId = useRef(0);
  useEffect(() => () => stop.current?.abort(), []);

  const say = (m: Omit<ChatMessage, 'id'>) => setMessages((all) => [...all, { ...m, id: nextId.current++ }]);

  /** Writes the recipe into the latest draft; undefined when nothing in it differs. */
  const apply = (into: (d: EditorDraft) => EditorDraft): ChatMessage['change'] => {
    let change: ChatMessage['change'];
    update((before) => {
      const after = into(before);
      const [was, is] = [toTidied(before), toTidied(after)];
      if (recipeText(was) === recipeText(is)) return before;
      change = { ...changesBetween(was, is), before, after: JSON.stringify(after), first: isEmpty(was) };
      return after;
    });
    return change;
  };

  const send = async (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    const history = messages.filter((m) => !m.retry);
    say({ who: 'cook', text });

    const about = getPrefs().aboutCook.trim();
    const swaps = about ? null : substitutesFor(text); // the built-in list doesn't know this cook's diet or allergies
    if (swaps) return say({ who: 'sage', text: `Instead of ${swaps.name}, try:`, swaps });

    setBusy(true);
    stop.current = new AbortController();
    const { signal } = stop.current;
    const empty = isEmpty(toTidied(draft));
    if (isLink(text)) {
      if (empty) await readLink(text, signal);
      else say({ who: 'sage', text: 'I can only read a link into an empty recipe. Save this one, then paste the link into a new recipe.' });
      return rest();
    }
    const pasted = empty && looksLikeRecipe(text);
    if (pasted) {
      await tidy(text, "Here's your recipe, tidied up. Check the amounts, then ask me to change anything.", signal);
      return rest();
    }
    const r = await askSage(
      recipeText(toTidied(draft)),
      [...history.slice(-TURNS).map((m) => ({ role: m.who, content: contentOf(m).slice(0, TURN_CHARS) })), { role: 'cook', content: text }],
      about,
      (answer) => {
        const { reply, recipe } = parseChat(answer);
        setSaying(reply);
        setLive(recipe);
      },
      signal,
    );
    if (r.ok) {
      setRemaining(r.remaining);
      const { reply, recipe } = parseChat(r.answer);
      const change = recipe ? apply((d) => applyChat(d, recipe)) : undefined;
      if (reply || change) say({ who: 'sage', text: reply || 'Done.', change });
      else say({ who: 'sage', text: sageErrorMessage('ai_failed'), retry: text });
    } else failed(r.error, text);
    rest();
  };

  const rest = () => {
    setBusy(false);
    setReading(false);
    setSaying('');
    setLive(null);
  };
  const failed = (error: Parameters<typeof sageErrorMessage>[0] | 'stopped', retry: string) =>
    say({ who: 'sage', text: error === 'stopped' ? 'Stopped. Nothing was changed.' : sageErrorMessage(error), retry });

  /** Recipe text from somewhere else, rewritten without adding anything. */
  const tidy = async (text: string, reply: string, signal: AbortSignal) => {
    const r = await tidyRecipe(text, setLive, signal);
    if (r.ok) say({ who: 'sage', text: reply, change: apply((d) => applyChat(d, r.recipe)) });
    else failed(r.error, text);
  };

  /** A recipe page or a YouTube video. The link stays as the recipe's source whatever happens. */
  const readLink = async (link: string, signal: AbortSignal) => {
    setReading(true);
    const r = await importFromLink(link);
    if (signal.aborted) return failed('stopped', link);
    if (!r.ok) {
      if (r.error !== 'bad_url') update((d) => ({ ...d, sourceUrl: link }));
      return say({ who: 'sage', text: importErrorMessage(r.error, 'status' in r ? r.status : undefined), retry: link });
    }
    const change = apply((d) => applyImport(d, r));
    if (r.recipe) return say({ who: 'sage', text: 'Here it is, as the page has it. Check the amounts, then ask me to change anything.', change });
    const text = recipeInDescription(r.video?.description ?? '');
    if (!text) {
      const why = r.video?.description === undefined ? "I couldn't read its description" : "its description doesn't have the recipe";
      return say({ who: 'sage', text: `I added the video, but ${why}. Paste the recipe here, or tell me what's in it, and I'll write it up.`, change });
    }
    setReading(false);
    await tidy(text, `I added the video and wrote up the recipe from its description${r.video?.author ? `, by ${r.video.author}` : ''}. Check it against the video.`, signal);
  };

  const last = messages.findLast((m) => m.change);
  return {
    messages,
    busy,
    /** Opening a link, before any words arrive. */
    reading,
    /** What the Sage is saying right now. */
    saying,
    /** The recipe the Sage is writing right now, as far as it has got. */
    live,
    remaining,
    send,
    stop: () => stop.current?.abort(),
    /** Only the newest change, and only while nothing was edited after it: an undo must not take the cook's own work along. */
    canUndo: (m: ChatMessage) => m === last && !busy && m.change?.after === JSON.stringify(draft),
    undo: (m: ChatMessage) => {
      const { before } = m.change!;
      update(() => before);
      setMessages((all) => all.map((x) => (x === m ? { ...x, change: undefined, text: `${x.text} (Undone.)` } : x)));
    },
    /** Ingredient and step lines the newest change brought in, to mark on the recipe. */
    marked: last?.change && !last.change.first && last.change.after === JSON.stringify(draft) ? last.change : undefined,
  };
}

const contentOf = (m: ChatMessage) => (m.swaps ? `${m.text} ${m.swaps.swaps.map((s) => `${s.use} (${s.how})`).join('; ')}` : m.text);
