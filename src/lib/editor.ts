// Block editor model (docs/UI-PLAN.md §3): a plain draft object plus pure operations on it.
// Components render the draft and call these; useRecipeEditor persists it as a device-local draft.
import { ingredientDefaults } from '@/engine/canonical';
import { formatAmount, kitchenFractions } from '@/engine/format';
import { scaleFactor, scaleQty } from '@/engine/scaler';
import { parseIngredientLine, UNITS } from '@/engine/units';
import { recipeDraftSchema } from '@/schemas/recipe';
import type { Block, Ingredient, Recipe, RecipeDraft, ScaleMode, TasteTag } from '@/types/recipe';
import type { ImportError, ImportResult } from '../../functions/api/import';
import { timerIn } from './duration';
import { scaleStep, type ScaledAmount } from './steps';
import { ingredientThreads } from './threads';
import type { TidiedRecipe } from './tidy';

export interface EditorIngredient extends Ingredient {
  line: string; // what the cook typed: "1½ cups flour, sifted"
  modeTouched?: boolean; // the cook overrode scaleMode/tags: stop applying dictionary defaults
}

export type EditorBlock =
  | { type: 'ingredient_group'; id: string; name: string; ingredients: EditorIngredient[] }
  | { type: 'step'; id: string; text: string; ingredientIds: string[]; timerSeconds?: number }
  | { type: 'video_clip'; id: string; url: string; start: string; end: string } // times as "m:ss"
  | { type: 'note' | 'taste_tip'; id: string; text: string };

export type BlockType = EditorBlock['type'];

/** Numbers stay as typed text until save, so a half-typed field never jumps or turns into 0. */
export interface EditorDraft {
  id: string;
  isNew: boolean;
  authorId: string;
  cookbookId: string;
  title: string;
  riddle: string;
  baseServings: string;
  prepMinutes: string;
  cookMinutes: string;
  makeAheadHours: string;
  holdsWell: boolean;
  sourceUrl: string;
  blocks: EditorBlock[];
  /** Saved fields the 1A editor doesn't edit, carried through unchanged. */
  keep: Pick<RecipeDraft, 'forkedFrom' | 'scalingProfile' | 'photoUrl' | 'deleted'>;
}

const uid = () => crypto.randomUUID();

// ---------- ingredients ----------

const VULGAR: [number, string][] = [[1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾']];

/** Exact text for a stored amount (no display rounding: editing must never change amounts). */
export function qtyText(q: number): string {
  const whole = Math.floor(q);
  const glyph = VULGAR.find(([v]) => Math.abs(q - whole - v) < 1e-9)?.[1];
  if (glyph) return `${whole || ''}${glyph}`;
  return String(Number(q.toFixed(4)));
}

export function lineOf(i: Ingredient): string {
  const unit = i.unit && (i.qty ?? 0) > 1 ? (UNITS[i.unit]?.plural ?? i.unit) : i.unit;
  return [i.qty === null ? '' : qtyText(i.qty), unit ?? '', i.name].filter(Boolean).join(' ');
}

/** Re-parse a typed line; dictionary defaults apply until the cook overrides the mode. */
export function ingredientFromLine(line: string, prev?: EditorIngredient): EditorIngredient {
  const { qty, unit, name } = parseIngredientLine(line);
  const defaults = ingredientDefaults(name);
  const base: EditorIngredient = { id: prev?.id ?? uid(), line, qty, unit, name, scaleMode: defaults.scaleMode };
  if (defaults.canonicalId) base.canonicalId = defaults.canonicalId;
  if (prev?.modeTouched) return { ...base, scaleMode: prev.scaleMode, tasteTags: prev.tasteTags, modeTouched: true };
  return defaults.tasteTags ? { ...base, tasteTags: defaults.tasteTags } : base;
}

// ---------- drafts ----------

export function newBlock(type: BlockType): EditorBlock {
  switch (type) {
    case 'ingredient_group':
      return { type, id: uid(), name: 'Ingredients', ingredients: [ingredientFromLine('')] };
    case 'step':
      return { type, id: uid(), text: '', ingredientIds: [] };
    case 'video_clip':
      return { type, id: uid(), url: '', start: '', end: '' };
    default:
      return { type, id: uid(), text: '' };
  }
}

/** A new recipe starts with one Ingredients group and one step, not a blank canvas. */
export function emptyDraft(id: string, authorId: string, cookbookId: string): EditorDraft {
  return {
    id,
    isNew: true,
    authorId,
    cookbookId,
    title: '',
    riddle: '',
    baseServings: '4',
    prepMinutes: '0',
    cookMinutes: '0',
    makeAheadHours: '0',
    holdsWell: false,
    sourceUrl: '',
    blocks: [newBlock('ingredient_group'), newBlock('step')],
    keep: {},
  };
}

export const clockText = (s?: number) => (s === undefined ? '' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);

export function fromRecipe(r: Recipe): EditorDraft {
  const blocks = r.blocks.map((b): EditorBlock => {
    switch (b.type) {
      case 'ingredient_group':
        return { ...b, ingredients: b.ingredients.map((i) => ({ ...i, line: lineOf(i), modeTouched: true })) };
      case 'step':
        return { ...b, ingredientIds: b.ingredientIds ?? [] };
      case 'video_clip':
        return { type: b.type, id: b.id, url: `https://youtu.be/${b.youtubeId}`, start: clockText(b.startTime), end: clockText(b.endTime) };
      default:
        return b;
    }
  });
  const { forkedFrom, scalingProfile, photoUrl, deleted } = r;
  return {
    id: r.id,
    isNew: false,
    authorId: r.authorId,
    cookbookId: r.cookbookId,
    title: r.title,
    riddle: r.riddle ?? '',
    baseServings: String(r.baseServings),
    prepMinutes: String(r.prepMinutes),
    cookMinutes: String(r.cookMinutes),
    makeAheadHours: String(r.makeAheadHours),
    holdsWell: r.holdsWell,
    sourceUrl: r.source.url ?? '',
    blocks,
    keep: { forkedFrom, scalingProfile, photoUrl, deleted },
  };
}

// ---------- block operations (all pure) ----------

const withBlocks = (d: EditorDraft, blocks: EditorBlock[]): EditorDraft => ({ ...d, blocks });

export function updateBlock(d: EditorDraft, i: number, patch: Partial<EditorBlock>): EditorDraft {
  return withBlocks(d, d.blocks.map((b, j) => (j === i ? ({ ...b, ...patch } as EditorBlock) : b)));
}

export function insertBlock(d: EditorDraft, type: BlockType, at = d.blocks.length): EditorDraft {
  return withBlocks(d, [...d.blocks.slice(0, at), newBlock(type), ...d.blocks.slice(at)]);
}

export function moveBlock(d: EditorDraft, i: number, delta: -1 | 1): EditorDraft {
  const j = i + delta;
  if (j < 0 || j >= d.blocks.length) return d;
  const blocks = [...d.blocks];
  [blocks[i], blocks[j]] = [blocks[j]!, blocks[i]!];
  return withBlocks(d, blocks);
}

/** Steps may only reference ingredients that still exist (the schema rejects dangling ids). */
function dropRefs(blocks: EditorBlock[], removed: Set<string>): EditorBlock[] {
  return blocks.map((b) => (b.type === 'step' ? { ...b, ingredientIds: b.ingredientIds.filter((id) => !removed.has(id)) } : b));
}

export function removeBlock(d: EditorDraft, i: number): EditorDraft {
  const b = d.blocks[i];
  const removed = new Set(b?.type === 'ingredient_group' ? b.ingredients.map((x) => x.id) : []);
  return withBlocks(d, dropRefs(d.blocks.filter((_, j) => j !== i), removed));
}

function updateIngredients(d: EditorDraft, bi: number, fn: (list: EditorIngredient[]) => EditorIngredient[]): EditorDraft {
  const b = d.blocks[bi];
  return b?.type === 'ingredient_group' ? updateBlock(d, bi, { ingredients: fn(b.ingredients) }) : d;
}

export const addIngredient = (d: EditorDraft, bi: number) =>
  updateIngredients(d, bi, (list) => [...list, ingredientFromLine('')]);

export const setIngredientLine = (d: EditorDraft, bi: number, ii: number, line: string) =>
  updateIngredients(d, bi, (list) => list.map((x, j) => (j === ii ? ingredientFromLine(line, x) : x)));

export const setScaleMode = (d: EditorDraft, bi: number, ii: number, scaleMode: ScaleMode) =>
  updateIngredients(d, bi, (list) => list.map((x, j) => (j === ii ? { ...x, scaleMode, modeTouched: true } : x)));

export const toggleTasteTag = (d: EditorDraft, bi: number, ii: number, tag: TasteTag) =>
  updateIngredients(d, bi, (list) =>
    list.map((x, j) => {
      if (j !== ii) return x;
      const tags = x.tasteTags ?? [];
      const tasteTags = tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag];
      return { ...x, tasteTags, modeTouched: true };
    }),
  );

export function removeIngredient(d: EditorDraft, bi: number, ii: number): EditorDraft {
  const b = d.blocks[bi];
  const gone = b?.type === 'ingredient_group' ? b.ingredients[ii]?.id : undefined;
  const next = updateIngredients(d, bi, (list) => list.filter((_, j) => j !== ii));
  return gone ? withBlocks(next, dropRefs(next.blocks, new Set([gone]))) : next;
}

export function toggleStepIngredient(d: EditorDraft, bi: number, ingredientId: string): EditorDraft {
  const b = d.blocks[bi];
  if (b?.type !== 'step') return d;
  const has = b.ingredientIds.includes(ingredientId);
  return updateBlock(d, bi, {
    ingredientIds: has ? b.ingredientIds.filter((x) => x !== ingredientId) : [...b.ingredientIds, ingredientId],
  });
}

export const allEditorIngredients = (d: EditorDraft) =>
  d.blocks.flatMap((b) => (b.type === 'ingredient_group' ? b.ingredients : []));

// ---------- save ----------

/** 11-char id from youtu.be/ID, youtube.com/watch?v=ID, /shorts/ID, /embed/ID or a bare id; '' if none. */
export function parseYouTubeId(input: string): string {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})(?![\w-])/);
  return m?.[1] ?? '';
}

/** "1:30" → 90, "90" → 90, "" → undefined, nonsense → NaN (the schema reports it). */
export function parseClock(text: string): number | undefined {
  const s = text.trim();
  if (!s) return undefined;
  const m = s.match(/^(?:(\d+):)?(\d+)$/);
  if (!m) return NaN;
  return m[1] === undefined ? Number(m[2]) : Number(m[1]) * 60 + Number(m[2]);
}

const num = (s: string) => (s.trim() === '' ? NaN : Number(s));

/**
 * The draft as a RecipeDraft, dropping blank rows and blank steps/notes (not content).
 * `paths` maps the RecipeDraft's block/ingredient indexes back to the editor's, so errors land
 * on the right block even after blanks were dropped.
 */
export function toRecipeDraft(d: EditorDraft): { recipe: RecipeDraft; paths: { block: number; ingredients: number[] }[] } {
  const paths: { block: number; ingredients: number[] }[] = [];
  const blocks: Block[] = [];
  d.blocks.forEach((b, bi) => {
    if (b.type === 'ingredient_group') {
      const kept = b.ingredients.map((x, ii) => [x, ii] as const).filter(([x]) => x.line.trim());
      blocks.push({
        type: b.type,
        id: b.id,
        name: b.name,
        ingredients: kept.map(([{ line: _line, modeTouched: _touched, ...i }]) => i),
      });
      paths.push({ block: bi, ingredients: kept.map(([, ii]) => ii) });
    } else if (b.type === 'video_clip') {
      if (!b.url.trim()) return;
      const startTime = parseClock(b.start);
      const endTime = parseClock(b.end);
      blocks.push({ type: b.type, id: b.id, youtubeId: parseYouTubeId(b.url), startTime, endTime });
      paths.push({ block: bi, ingredients: [] });
    } else {
      if (!b.text.trim()) return;
      blocks.push(b.type === 'step' ? { ...b, ingredientIds: b.ingredientIds } : b);
      paths.push({ block: bi, ingredients: [] });
    }
  });

  const ingredientIds = new Set(blocks.flatMap((b) => (b.type === 'ingredient_group' ? b.ingredients.map((i) => i.id) : [])));
  for (const b of blocks) if (b.type === 'step') b.ingredientIds = b.ingredientIds?.filter((id) => ingredientIds.has(id));

  const canonicalIds = [
    ...new Set(blocks.flatMap((b) => (b.type === 'ingredient_group' ? b.ingredients.flatMap((i) => i.canonicalId ?? []) : []))),
  ];
  const url = d.sourceUrl.trim();
  const riddle = (d.riddle ?? '').trim(); // drafts saved on this device before the riddle field have none
  return {
    recipe: {
      id: d.id,
      cookbookId: d.cookbookId,
      authorId: d.authorId,
      title: d.title,
      ...(riddle ? { riddle } : {}),
      baseServings: num(d.baseServings),
      prepMinutes: num(d.prepMinutes),
      cookMinutes: num(d.cookMinutes),
      makeAheadHours: num(d.makeAheadHours),
      holdsWell: d.holdsWell,
      source: url ? { type: isYouTube(url) ? 'youtube' : 'url', url } : { type: 'original' },
      blocks,
      canonicalIds,
      ...d.keep,
    },
    paths,
  };
}

function isYouTube(url: string): boolean {
  try {
    return /(^|\.)(youtube(-nocookie)?\.com|youtu\.be)$/.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

// ---------- the Sage's chat ----------

/** Nothing written yet: no title, ingredients, steps, notes or clips. */
export const isBlank = (d: EditorDraft) =>
  !d.title.trim() && d.blocks.every((b) => (b.type === 'ingredient_group' ? b.ingredients.every((i) => !i.line.trim()) : b.type === 'video_clip' ? !b.url.trim() : !b.text.trim()));

// Equipment and swaps live in ordinary notes, known by their first word, so the recipe format stays as it is.
const noteBody = (d: EditorDraft, label: 'Equipment' | 'Swaps') =>
  d.blocks.flatMap((b) => (b.type === 'note' && b.text.startsWith(`${label}:`) ? b.text.slice(label.length + 1).trim() : []))[0] || undefined;

/** The draft as the Sage reads and writes recipes: one list of ingredients, one of steps, and its notes. */
export function toTidied(d: EditorDraft): TidiedRecipe {
  const amount = (s: string) => (Number(s) > 0 ? Number(s) : undefined);
  return {
    title: d.title.trim(),
    riddle: d.riddle?.trim() || undefined,
    servings: amount(d.baseServings),
    prepMinutes: amount(d.prepMinutes),
    cookMinutes: amount(d.cookMinutes),
    ingredients: allEditorIngredients(d).map((i) => i.line.trim()).filter(Boolean),
    steps: d.blocks.flatMap((b) => (b.type === 'step' && b.text.trim() ? b.text.trim() : [])),
    equipment: noteBody(d, 'Equipment'),
    tips: d.blocks.flatMap((b) => (b.type === 'taste_tip' && b.text.trim() ? b.text.trim() : [])),
    swaps: noteBody(d, 'Swaps')?.split('\n').map((l) => l.replace(/^[-•*]\s*/, '').trim()).filter(Boolean),
  };
}

const flat = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
const same = (a: string, b: string) => flat(a) === flat(b);

/** New or reworded steps get a timer from the time they name and links to the ingredients they mention, for Cooking Mode. */
function dressSteps(blocks: EditorBlock[], fresh: Set<string>): EditorBlock[] {
  const threads = ingredientThreads({ blocks: blocks.filter((b) => b.type === 'ingredient_group' || b.type === 'step') });
  return blocks.map((b) => {
    if (b.type !== 'step' || !fresh.has(b.id)) return b;
    const named = [...threads].filter(([, steps]) => steps.some((s) => s.id === b.id)).map(([id]) => id);
    const timerSeconds = timerIn(b.text);
    return { type: b.type, id: b.id, text: b.text, ingredientIds: named, ...(timerSeconds && { timerSeconds }) };
  });
}

/** The Sage's equipment, tips and swaps as notes. Whatever the answer leaves out stays as it was. */
function withNotes(blocks: EditorBlock[], r: TidiedRecipe): EditorBlock[] {
  let out = blocks;
  const put = (label: 'Equipment' | 'Swaps', body: string, at: number) => {
    const text = `${label}:${body}`;
    const old = out.findIndex((b) => b.type === 'note' && b.text.startsWith(`${label}:`));
    if (old < 0) out = [...out.slice(0, at), { type: 'note', id: uid(), text }, ...out.slice(at)];
    else out = out.map((b, i) => (i === old && b.type === 'note' && !same(b.text, text) ? { ...b, text } : b));
  };
  if (r.equipment) put('Equipment', ` ${r.equipment}`, Math.max(0, out.findIndex((b) => b.type === 'ingredient_group')));
  if (r.tips?.length) {
    const fresh = r.tips.filter((t) => !out.some((b) => b.type === 'taste_tip' && same(b.text, t)));
    out = out.filter((b) => b.type !== 'taste_tip' || r.tips!.some((t) => same(b.text, t)));
    const at = out.findLastIndex((b) => b.type === 'step' || b.type === 'taste_tip') + 1;
    out = [...out.slice(0, at), ...fresh.map((text): EditorBlock => ({ type: 'taste_tip', id: uid(), text })), ...out.slice(at)];
  }
  if (r.swaps?.length) put('Swaps', r.swaps.map((s) => `\n- ${s}`).join(''), out.length);
  return out;
}

/**
 * The whole draft for another number of people, by the app's own scaler, with the amounts the steps name.
 * shortcut: amounts are stored as they read ("1¾ tsp"), so scaling back and forth can drift a little.
 */
export function scaleDraft(d: EditorDraft, servings: number): EditorDraft {
  const f = scaleFactor(Number(d.baseServings), servings);
  const rows = scaledAmounts(d, servings);
  const scaled = (i: EditorIngredient): EditorIngredient => {
    if (i.qty === null) return i;
    const line = `${formatAmount(scaleQty(i, f), i.unit)} ${i.name}`;
    return { ...i, line, qty: parseIngredientLine(line).qty };
  };
  return { ...d, baseServings: String(servings), blocks: d.blocks.map((b) => (b.type === 'ingredient_group' ? { ...b, ingredients: b.ingredients.map(scaled) } : b.type === 'step' ? { ...b, text: scaleStep(b.text, rows) } : b)) };
}

/** Each ingredient's amount for another number of people. */
export const scaledAmounts = (d: EditorDraft, servings: number): ScaledAmount[] =>
  allEditorIngredients(d).map((i) => ({ ingredient: i, qty: scaleQty(i, scaleFactor(Number(d.baseServings), servings)) }));

/**
 * The Sage's rewritten recipe into the draft, touching only what changed: groups, scaling choices, links and timers of
 * unchanged steps, the cook's notes, clips and planning details stay. A list the answer left out entirely is kept, not emptied.
 */
export function applyChat(d: EditorDraft, r: TidiedRecipe): EditorDraft {
  if (isBlank(d)) return applyTidy(d, r);

  const old = d.blocks.flatMap((b, bi) => (b.type === 'ingredient_group' ? b.ingredients.filter((i) => i.line.trim()).map((ing) => ({ ing, bi })) : []));
  const free = new Set(old);
  const take = (match: (i: EditorIngredient) => boolean) => {
    const hit = [...free].find((o) => match(o.ing));
    if (hit) free.delete(hit);
    return hit;
  };
  // Unchanged lines claim their row first, then a line about the same ingredient takes over the row it replaces.
  const rows = r.ingredients.map((line) => ({ line, hit: take((i) => same(i.line, line)) }));
  const groups = new Map<number, EditorIngredient[]>();
  let bi = old[0]?.bi ?? d.blocks.findIndex((b) => b.type === 'ingredient_group');
  for (const { line, hit } of rows) {
    const fresh = ingredientFromLine(line);
    const from = hit ?? take((i) => same(i.name, fresh.name));
    bi = from?.bi ?? bi;
    groups.set(bi, [...(groups.get(bi) ?? []), hit ? hit.ing : from ? ingredientFromLine(line, from.ing) : fresh]);
  }

  const oldSteps = d.blocks.flatMap((b) => (b.type === 'step' ? [b] : []));
  const freeSteps = new Set(oldSteps);
  const kept = r.steps.map((text) => {
    const hit = [...freeSteps].find((s) => same(s.text, text));
    if (hit) freeSteps.delete(hit);
    return hit;
  });
  const steps = r.steps.map((text, i): EditorBlock => {
    if (kept[i]) return kept[i];
    const place = r.steps.length === oldSteps.length ? oldSteps[i]! : undefined; // reworded in place
    if (!place || !freeSteps.delete(place)) return { type: 'step', id: uid(), text, ingredientIds: [] };
    return { type: 'step', id: place.id, text, ingredientIds: place.ingredientIds };
  });

  const lastStep = d.blocks.findLastIndex((b) => b.type === 'step');
  let next = 0;
  let blocks = d.blocks.flatMap((b, i): EditorBlock[] => {
    if (b.type === 'ingredient_group') {
      if (!r.ingredients.length) return [b];
      const ingredients = groups.get(i);
      return ingredients ? [{ ...b, ingredients }] : [];
    }
    if (b.type !== 'step' || !r.steps.length) return [b];
    const slots = i === lastStep ? steps.slice(next) : steps.slice(next, next + 1);
    next += slots.length;
    return slots;
  });
  if (r.ingredients.length && groups.has(-1)) blocks = [{ type: 'ingredient_group', id: uid(), name: 'Ingredients', ingredients: groups.get(-1)! }, ...blocks];
  if (lastStep < 0) blocks = [...blocks, ...steps];
  const alive = new Set(blocks.flatMap((b) => (b.type === 'ingredient_group' ? b.ingredients.map((i) => i.id) : [])));
  const gone = new Set(old.map((o) => o.ing.id).filter((id) => !alive.has(id)));

  const str = (n: number | undefined, fallback: string) => (n === undefined ? fallback : String(n));
  return {
    ...d,
    title: r.title || d.title,
    riddle: r.riddle ?? d.riddle, // the Sage copies it unless the dish changed
    baseServings: str(r.servings, d.baseServings),
    prepMinutes: str(r.prepMinutes, d.prepMinutes),
    cookMinutes: str(r.cookMinutes, d.cookMinutes),
    blocks: withNotes(dressSteps(dropRefs(blocks, gone), new Set(steps.filter((_, i) => !kept[i]).map((s) => s.id))), r),
  };
}

// ---------- import (UI-PLAN §3 "Import from a link") ----------

/** Fills the draft from an import; cookbook and planning details stay, missing fields keep what was there. */
export function applyImport(d: EditorDraft, r: Extract<ImportResult, { ok: true }>): EditorDraft {
  const rec = r.recipe;
  const blocks: EditorBlock[] = [];
  if (r.video) {
    const start = clockText(r.source.startTime);
    blocks.push({ type: 'video_clip', id: uid(), url: `https://youtu.be/${r.video.youtubeId}`, start, end: '' });
  }
  const lines = rec?.ingredients.length ? rec.ingredients : [''];
  blocks.push({ type: 'ingredient_group', id: uid(), name: 'Ingredients', ingredients: lines.map((l) => ingredientFromLine(kitchenFractions(l))) });
  for (const text of rec?.steps.length ? rec.steps : ['']) blocks.push({ type: 'step', id: uid(), text, ingredientIds: [] });
  const str = (n: number | undefined, fallback: string) => (n === undefined ? fallback : String(n));
  return {
    ...d,
    title: rec?.title || r.video?.title || d.title,
    baseServings: str(rec?.servings, d.baseServings),
    prepMinutes: str(rec?.prepMinutes, d.prepMinutes),
    cookMinutes: str(rec?.cookMinutes, d.cookMinutes),
    sourceUrl: r.source.url ?? d.sourceUrl,
    blocks: dressSteps(blocks, new Set(blocks.map((b) => b.id))),
  };
}

/** The Sage's tidied recipe into the draft, like an import; a riddle the cook already wrote is kept. */
export function applyTidy(d: EditorDraft, r: TidiedRecipe): EditorDraft {
  const next = applyImport(d, { ok: true, source: { type: 'original' }, recipe: r });
  return { ...next, blocks: withNotes(next.blocks, r), riddle: (d.riddle ?? '').trim() ? d.riddle : (r.riddle ?? d.riddle ?? '') };
}

const IMPORT_ERRORS: Record<ImportError | 'unreachable', string> = {
  bad_url: "That isn't a web link.",
  not_html: "That link isn't a web page.",
  no_recipe: "Couldn't find a recipe on that page.",
  too_large: 'That page is too large to read.',
  timeout: "The site didn't answer in time.",
  fetch_failed: "The site didn't let us read the page.",
  unreachable: "Couldn't reach the importer. Check your connection.",
};

/** Why the import failed, and the way on: pasting its text (the link is kept as the source unless it wasn't a link). */
export function importErrorMessage(error: ImportError | 'unreachable', status?: number): string {
  const why = error === 'fetch_failed' && status ? `The site didn't let us read the page (error ${status}).` : IMPORT_ERRORS[error];
  return `${why} Paste the recipe's text here instead${error === 'bad_url' ? '.' : '; the link is saved as its source.'}`;
}

export interface FieldError {
  /** Editor location: a top-level field name, or "block:3" / "block:3:ingredient:1". */
  at: string;
  message: string;
}

const FIELD_LABELS: Record<string, string> = {
  title: 'Title',
  riddle: 'Riddle',
  baseServings: 'Servings',
  prepMinutes: 'Prep minutes',
  cookMinutes: 'Cook minutes',
  makeAheadHours: 'Make-ahead hours',
  source: 'Source link',
  cookbookId: 'Cookbook',
};

/** Validates with the same Zod schema the rules mirror; errors point at editor fields/blocks. */
export function validateDraft(d: EditorDraft): { ok: true; recipe: RecipeDraft } | { ok: false; errors: FieldError[] } {
  const { recipe, paths } = toRecipeDraft(d);
  const result = recipeDraftSchema.safeParse(recipe);
  if (result.success) return { ok: true, recipe: result.data };
  const errors = result.error.issues.map((issue): FieldError => {
    const [field, bIdx, , iIdx] = issue.path;
    if (field === 'blocks' && typeof bIdx === 'number') {
      const p = paths[bIdx];
      const ing = typeof iIdx === 'number' ? p?.ingredients[iIdx] : undefined;
      return { at: ing === undefined ? `block:${p?.block}` : `block:${p?.block}:ingredient:${ing}`, message: issue.message };
    }
    const name = String(field ?? 'recipe');
    const label = FIELD_LABELS[name];
    return { at: name, message: label ? `${label}: ${issue.message}` : issue.message };
  });
  return { ok: false, errors };
}
