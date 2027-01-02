import { useEffect, useRef, useState } from 'react';
import { STARTERS } from '@/data/starters';
import type { Substitute } from '@/data/substitutes';
import { changesBetween, isLink, isTalk, lacksFlame, limitToLift, looksLikeRecipe, parseChat, recipeInDescription, recipeText, sageErrorMessage, servingsAsked, servingsNote, socialPost, stepsWithAmounts, wantsRecipe } from '@/lib/chat';
import { allEditorIngredients, applyChat, applyImport, importErrorMessage, scaleDraft, scaledAmounts, toTidied, type EditorDraft } from '@/lib/editor';
import { useUser } from '@/hooks/useAuth';
import { askCookbook, cookbookQuestion, type CookbookAnswer } from '@/lib/cookbook-search';
import { withoutScaled } from '@/lib/steps';
import { substitutesFor } from '@/lib/substitutes';
import type { TidiedRecipe } from '@/lib/tidy';
import { importFromLink } from '@/services/importer';
import { getPrefs } from '@/services/prefs';
import { MAX_SECONDS, readMedia } from '@/services/media';
import { askSage, listen, writeRecipe } from '@/services/sage';
import type { Recipe } from '@/types/recipe';
import { isHinglish } from '../../functions/lib/language';

export interface ChatMessage {
  id: number;
  who: 'cook' | 'sage';
  text: string;
  /** From the built-in list: ingredient → what to use instead. */
  swaps?: { name: string; swaps: Substitute[] };
  /** Saved recipes that answer the question. */
  found?: CookbookAnswer['found'];
  /** What this answer changed. `first` = it filled an empty page; `pending` = waiting for Keep or Discard. */
  change?: ReturnType<typeof changesBetween> & { first?: boolean; pending?: boolean };
  /** A follow-up the cook can send with one tap. */
  next?: { label: string; text: string };
  /** Discarded or undone: it and its question are left out of what the Sage is told, or it builds on them anyway (seen live). */
  dropped?: boolean;
  /** The day's limit is reached, and this lifts it. */
  join?: 'account' | 'confirm';
  /** The question to send again after a failure. */
  retry?: string;
}

/** Enough to follow the talk; the recipe itself is always sent in full. */
const TURNS = 8;
const TURN_CHARS = 1500;

/** No ingredients and no steps yet; a title or a video may already be there. */
export const isEmpty = (r: TidiedRecipe) => !r.ingredients.length && !r.steps.length;

/**
 * The talk with the Sage about one draft. A recipe for an empty page goes straight into the draft; a change to one that is
 * there waits as a proposal, which further changes build on, until the cook keeps or discards it. Saving is separate.
 * Questions about saved recipes are answered here, from `recipes` (null = still loading); the Sage's server never sees them.
 * shortcut: the talk and the proposal live in memory, so a reload loses both; store them with the conversations (Phase 4).
 */
export function useSageChat(draft: EditorDraft, update: (change: (d: EditorDraft) => EditorDraft) => void, recipes: Recipe[] | null) {
  const user = useUser();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  /** What is being opened, heard or watched; '' = nothing. */
  const [reading, setReading] = useState('');
  const [saying, setSaying] = useState('');
  const [proposal, setProposal] = useState<EditorDraft | null>(null);
  /** The newest change that reached the draft, for Undo. */
  const [applied, setApplied] = useState<{ before: EditorDraft; after: string } | null>(null);
  const [live, setLive] = useState<TidiedRecipe | null>(null);
  const [remaining, setRemaining] = useState<number>();
  /** A guest has reached the day's limit: the popup that offers to sign in. */
  const [signIn, setSignIn] = useState<'questions' | 'files' | null>(null);
  const stop = useRef<AbortController>(null);
  const nextId = useRef(0);
  useEffect(() => () => stop.current?.abort(), []);
  const latest = useRef(draft); // an answer takes a while, and the form may be typed in meanwhile
  useEffect(() => void (latest.current = draft), [draft]);

  const say = (m: Omit<ChatMessage, 'id'>) => setMessages((all) => [...all, { ...m, id: nextId.current++ }]);

  /** Fills an empty page, or proposes the change; undefined when nothing differs. */
  const apply = (into: (d: EditorDraft) => EditorDraft): ChatMessage['change'] => {
    let change: ChatMessage['change'];
    const compare = (before: EditorDraft) => {
      const after = into(before);
      const [was, is] = [toTidied(before), toTidied(after)];
      if (recipeText(was) === recipeText(is)) return before;
      change = changesBetween(was, is);
      return after;
    };
    if (isEmpty(toTidied(latest.current))) {
      update((before) => {
        const after = compare(before);
        if (change) {
          change.first = true;
          setApplied({ before, after: JSON.stringify(after) });
        }
        return after;
      });
    } else {
      const after = compare(proposal ?? latest.current);
      if (change) {
        change.pending = true;
        setProposal(after);
      }
    }
    return change;
  };

  const send = async (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    const history = messages.filter((m, i) => !m.retry && !m.dropped && !messages[i + 1]?.dropped);
    say({ who: 'cook', text });

    const about = getPrefs().aboutCook.trim();
    const swaps = about ? null : substitutesFor(text); // the built-in list doesn't know this cook's diet or allergies
    if (swaps) return say({ who: 'sage', text: isHinglish(text) ? `${swaps.name} ki jagah ye try karo:` : `Instead of ${swaps.name}, try:`, swaps });

    const now = proposal ?? draft;
    const asked = cookbookQuestion(text);
    if (asked && !(asked.kind === 'similar' && isEmpty(toTidied(now)))) return search(asked, now, text, about);
    const servings = isEmpty(toTidied(now)) ? null : servingsAsked(text, Number(now.baseServings));
    if (servings) return resize(now, servings, isHinglish(text));

    setBusy(true);
    stop.current = new AbortController();
    const { signal } = stop.current;
    const empty = isEmpty(toTidied(now));
    if (isLink(text)) {
      if (empty) await readLink(text, signal);
      else say({ who: 'sage', text: 'I can only read a link into an empty recipe. Save this one, then paste the link into a new recipe.' });
      return rest();
    }
    // Right after a social link a short text with amounts is its caption, not a wish.
    const pasted = empty && (looksLikeRecipe(text) || Boolean(socialPost(now.sourceUrl) && recipeInDescription(text)));
    if (pasted) {
      await tidy(text, "Here's your recipe, tidied up. Check the amounts, then ask me to change anything.", signal);
      return rest();
    }
    const ask = (path: 'ask' | 'chat') => askSage(
      path,
      recipeText(toTidied(proposal ?? latest.current)),
      [...history.slice(-TURNS).map((m) => ({ role: m.who, content: contentOf(m).slice(0, TURN_CHARS) })), { role: 'cook', content: text }],
      about,
      (answer) => {
        const { reply, recipe } = parseChat(answer);
        setSaying(reply);
        setLive(path === 'ask' ? recipe : null);
      },
      signal,
    );
    if (!empty && isTalk(text)) {
      const r = await ask('chat');
      // Handed on to the full model: an order after all, chat used up for today, or the small model is down.
      if (r.ok ? !wantsRecipe(r.answer) : r.error !== 'limit' && r.error !== 'ai_failed') {
        if (r.ok) say({ who: 'sage', text: parseChat(r.answer).reply });
        else failed(r.error, text);
        return rest();
      }
      setSaying('');
    }
    const r = await ask('ask');
    if (r.ok) {
      setRemaining(r.remaining);
      const { reply, recipe } = parseChat(r.answer);
      const change = recipe ? apply((d) => applyChat(d, recipe)) : undefined;
      const next = change?.first && lacksFlame(recipe!.steps) ? ADD_FLAME : undefined;
      if (reply || change) say({ who: 'sage', text: reply || doneText(recipe?.title, change?.first, isHinglish(text)), change, next });
      else say({ who: 'sage', text: sageErrorMessage('ai_failed'), retry: text });
    } else failed(r.error, text);
    rest();
  };

  /** "What can I make with rice and peas?": the cook's own recipes, no AI. */
  const search = (asked: NonNullable<ReturnType<typeof cookbookQuestion>>, now: EditorDraft, question: string, about: string) => {
    if (!recipes) return say({ who: 'sage', text: 'Your cookbook is still opening. Ask me again in a moment.', retry: question });
    // The starters were not chosen by this cook, so they may not fit a diet or allergy.
    const { text, found, write } = askCookbook(asked, recipes, about ? [] : STARTERS, { id: now.id, ingredients: allEditorIngredients(now) });
    const empty = isEmpty(toTidied(now));
    say({
      who: 'sage',
      text: found.length || !write ? text : empty ? `${text} Shall I write one?` : `${text} For a new one, open Add recipe and ask me there.`,
      found,
      next: write && empty ? { label: 'Write me a new one', text: write } : undefined,
    });
  };

  /** "Make it for three": the app's own scaler, no AI. */
  const resize = (now: EditorDraft, servings: number, hinglish: boolean) => {
    const from = Number(now.baseServings);
    if (from === servings) return say({ who: 'sage', text: hinglish ? `Ye pehle se ${servings} logon ke liye hai.` : `It already serves ${servings}.` });
    const change = apply((d) => scaleDraft(d, servings));
    const rows = scaledAmounts(now, servings);
    const steps = stepsWithAmounts(toTidied(now).steps.map((s) => withoutScaled(s, rows)));
    const gentle = servings > from && allEditorIngredients(now).some((i) => i.scaleMode === 'dampened' && i.qty !== null);
    const inSteps = steps.length ? ` ${steps.length === 1 ? 'Step' : 'Steps'} ${steps.join(', ')} may still ${steps.length === 1 ? 'name an old amount' : 'name old amounts'}.` : '';
    say({
      who: 'sage',
      text: hinglish
        ? `Ho gaya, ab ye ${servings} logon ke liye hai.${gentle ? ' Namak aur masale thode kam badhaye hain, taaki zyada na ho jaye.' : ''} Pakane ka time thoda badal sakta hai, dekh kar pakana.${steps.length ? ` Step ${steps.join(', ')} mein purani amount ho sakti hai.` : ''}`
        : `Here it is for ${servings}.${gentle ? ' Salt and spices grow more slowly than the rest, so it won’t be over-seasoned.' : ''} Cooking times can shift a little, so go by how it looks.${inSteps}`,
      change,
      next: inSteps ? { label: 'Fix the steps', text: `Update the amounts named in the steps to match the ingredients, now that it serves ${servings}. Change nothing else.` } : undefined,
    });
  };

  const rest = () => {
    setBusy(false);
    setReading('');
    setSaying('');
    setLive(null);
  };
  const failed = (error: Parameters<typeof sageErrorMessage>[0] | 'stopped', retry: string) => {
    const lift = error === 'limit' ? limitToLift(user) : null;
    if (lift?.join === 'account') setSignIn('questions');
    say({ who: 'sage', text: error === 'stopped' ? 'Stopped. Nothing was changed.' : sageErrorMessage(error), ...lift, retry });
  };

  /** Recipe text from somewhere else, rewritten without adding anything. */
  const tidy = async (text: string, reply: string, signal: AbortSignal) => {
    const r = await writeRecipe('tidy', { text }, setLive, signal);
    if (r.ok) say({ who: 'sage', text: reply + servingsNote(r.recipe.servings, latest.current.baseServings), change: apply((d) => applyChat(d, r.recipe)) });
    else failed(r.error, text);
  };

  /** A recipe page or a YouTube video. The link stays as the recipe's source whatever happens. */
  const readLink = async (link: string, signal: AbortSignal) => {
    const post = socialPost(link);
    if (post) {
      update((d) => ({ ...d, sourceUrl: post.url }));
      return say({ who: 'sage', text: `I can't open ${post.site} posts, but I saved the link as the recipe's source. Paste the caption here and I'll write it up. If the recipe is only in the video, save it to your device and use Add file.` });
    }
    setReading('Opening the link');
    const r = await importFromLink(link);
    if (signal.aborted) return failed('stopped', link);
    if (!r.ok) {
      if (r.error !== 'bad_url') update((d) => ({ ...d, sourceUrl: link }));
      return say({ who: 'sage', text: importErrorMessage(r.error, 'status' in r ? r.status : undefined), retry: link });
    }
    const change = apply((d) => applyImport(d, r));
    if (r.recipe) return say({ who: 'sage', text: `Here it is, as the page has it. Check the amounts, then ask me to change anything.${servingsNote(r.recipe.servings, latest.current.baseServings)}`, change });
    const text = recipeInDescription(r.video?.description ?? '');
    if (!text) {
      setReading('Watching the video');
      const seen = r.video ? await writeRecipe('youtube', { id: r.video.youtubeId }, setLive, signal) : null;
      setLive(null);
      if (seen?.ok) return say({ who: 'sage', text: `I watched the video${r.video?.author ? ` by ${r.video.author}` : ''} and wrote this down. ${GUESSED}${servingsNote(seen.recipe.servings, latest.current.baseServings)}`, change: apply((d) => applyChat(d, seen.recipe)) });
      if (seen?.error === 'stopped') return say({ who: 'sage', text: 'Stopped. The video is added, but not its recipe.', change });
      const why = seen?.error === 'limit' ? "I've watched all the videos I can for you today" : r.video?.description === undefined ? "I couldn't read its description" : "its description doesn't have the recipe";
      return say({ who: 'sage', text: `I added the video, but ${why}. Paste the recipe here, or tell me what's in it, and I'll write it up.`, change });
    }
    setReading('');
    await tidy(`${r.video?.title ?? ''}\n\n${text}`.trim(), `I added the video and wrote up the recipe from its description${r.video?.author ? `, by ${r.video.author}` : ''}. Check it against the video.`, signal);
  };

  /** A video or photo from the cook's device. Only on an empty page: it writes a whole recipe. */
  const sendFile = async (file: File) => {
    if (busy) return;
    const video = !file.type.startsWith('image/');
    say({ who: 'cook', text: `${video ? 'Video' : 'Photo'}: ${file.name}` });
    setBusy(true);
    stop.current = new AbortController();
    const { signal } = stop.current;
    const done = (text: string, change?: ChatMessage['change']) => {
      const lift = text === NO_MORE_FILES ? limitToLift(user) : null;
      if (lift?.join === 'account') setSignIn('files');
      say({ who: 'sage', text, change, ...lift });
      rest();
    };
    setReading(video ? 'Opening the video' : 'Opening the photo');
    const media = await readMedia(file);
    if (signal.aborted) return done('Stopped. Nothing was changed.');
    if (media === 'too_big') return done(`That video is too big. Use one of up to ${MAX_SECONDS / 60} minutes and 200 MB.`);
    if (media === 'unreadable') return done("I couldn't open that file. Try an MP4 video, or a JPG or PNG picture.");
    let heard = '';
    if (media.sound) {
      setReading('Listening');
      const r = await listen(media.sound, signal);
      if (r.ok) heard = r.text; // without the words the pictures still help
      else if (r.error === 'limit') return done(NO_MORE_FILES);
    }
    setReading(video ? 'Watching the video' : 'Reading the photo');
    const r = signal.aborted ? { ok: false as const, error: 'stopped' as const } : await writeRecipe('look', { pictures: media.pictures, heard }, setLive, signal);
    if (!r.ok) return done(r.error === 'stopped' ? 'Stopped. Nothing was changed.' : r.error === 'limit' ? NO_MORE_FILES : r.error === 'ai_failed' ? "I couldn't find a recipe in that. Try another file, or tell me what's in it." : sageErrorMessage(r.error));
    const how = !video ? 'I read your photo and wrote this down.' : heard ? 'I watched and listened to your video and wrote this down.' : 'I heard no words in your video, so this comes from its pictures alone.';
    done(`${how} ${GUESSED}${servingsNote(r.recipe.servings, latest.current.baseServings)}`, apply((d) => applyChat(d, r.recipe)));
  };

  /** Closes the open proposal's messages. A note marks them as turned down. */
  const settle = (note = '') => {
    setProposal(null);
    setMessages((all) => all.map((m) => (m.change?.pending ? { ...m, next: undefined, text: m.text + note, dropped: Boolean(note), change: note ? undefined : { ...m.change, pending: false } } : m)));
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
    signIn,
    closeSignIn: () => setSignIn(null),
    send,
    sendFile,
    stop: () => stop.current?.abort(),
    /** The changed recipe, waiting for the cook's Keep or Discard. */
    proposal,
    keep: () => {
      if (!proposal || busy) return;
      setApplied({ before: draft, after: JSON.stringify(proposal) });
      update(() => proposal);
      settle();
    },
    discard: () => settle(' (Discarded.)'),
    /** The newest answer that changed something: it carries the buttons. */
    newest: last,
    /** Only the newest change, and only while nothing was edited after it: an undo must not take the cook's own work along. */
    canUndo: (m: ChatMessage) => m === last && !busy && !proposal && applied?.after === JSON.stringify(draft),
    undo: (m: ChatMessage) => {
      update(() => applied!.before);
      setMessages((all) => all.map((x) => (x === m ? { ...x, change: undefined, dropped: true, text: `${x.text} (Undone.)` } : x)));
    },
  };
}

/** When the Sage wrote the recipe but said nothing with it. */
const doneText = (title: string | undefined, first: boolean | undefined, hinglish: boolean) =>
  !first ? (hinglish ? 'Ho gaya.' : 'Done.')
  : hinglish ? `Ye lo, ${title || 'aapki recipe'}! Amounts dekh lo, aur kuch badalna ho to bolo.`
  : `Here's your ${title || 'recipe'}. Check the amounts, then tell me what to change.`;
const ADD_FLAME = { label: 'Add flame levels', text: 'Add the flame level (low, medium, medium-high or high) to every step that cooks on the stove. Change nothing else.' };
const GUESSED = 'Lines marked "guessed" have an amount that wasn\'t given, so check those.';
const NO_MORE_FILES = "That's all the videos and photos I can look at for you today. Paste the recipe as text, or come back tomorrow.";

const contentOf = (m: ChatMessage) => (m.swaps ? `${m.text} ${m.swaps.swaps.map((s) => `${s.use} (${s.how})`).join('; ')}` : m.text);
