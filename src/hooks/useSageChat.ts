import { useEffect, useRef, useState } from 'react';
import type { Substitute } from '@/data/substitutes';
import { changesBetween, looksLikeRecipe, parseChat, recipeText, sageErrorMessage } from '@/lib/chat';
import { applyChat, isBlank, toTidied, type EditorDraft } from '@/lib/editor';
import { substitutesFor } from '@/lib/substitutes';
import type { TidiedRecipe } from '@/lib/tidy';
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

/**
 * The talk with the Sage about one draft. Changes go straight into the draft (never the saved recipe), each with an Undo.
 * shortcut: the talk lives in memory, so a reload keeps the recipe but not the messages; store it if cooks miss it.
 */
export function useSageChat(draft: EditorDraft, update: (change: (d: EditorDraft) => EditorDraft) => void) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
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
      change = { ...changesBetween(was, is), before, after: JSON.stringify(after), first: isBlank(before) };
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
    const pasted = isBlank(draft) && looksLikeRecipe(text);
    const r = pasted
      ? await tidyRecipe(text, setLive, signal)
      : await askSage(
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
      setRemaining(pasted ? undefined : r.remaining);
      const { reply, recipe } = 'recipe' in r ? { reply: "Here's your recipe, tidied up. Check the amounts, then ask me to change anything.", recipe: r.recipe } : parseChat(r.answer);
      const change = recipe ? apply((d) => applyChat(d, recipe)) : undefined;
      if (reply || change) say({ who: 'sage', text: reply || 'Done.', change });
      else say({ who: 'sage', text: sageErrorMessage('ai_failed'), retry: text });
    } else say({ who: 'sage', text: r.error === 'stopped' ? 'Stopped. Nothing was changed.' : sageErrorMessage(r.error), retry: text });
    setBusy(false);
    setSaying('');
    setLive(null);
  };

  const last = messages.findLast((m) => m.change);
  return {
    messages,
    busy,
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
