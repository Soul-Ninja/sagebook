// Block editor model (docs/UI-PLAN.md §3): a plain draft object plus pure operations on it.
// Components render the draft and call these; useRecipeEditor persists it as a device-local draft.
import { ingredientDefaults } from '@/engine/canonical';
import { parseIngredientLine } from '@/engine/units';
import { recipeDraftSchema } from '@/schemas/recipe';
import type { Block, Ingredient, Recipe, RecipeDraft, ScaleMode, TasteTag } from '@/types/recipe';
import type { ImportError, ImportResult } from '../../functions/api/import';
import type { TidyError } from '../../functions/api/sage/tidy';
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
  return [i.qty === null ? '' : qtyText(i.qty), i.unit ?? '', i.name].filter(Boolean).join(' ');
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
  blocks.push({ type: 'ingredient_group', id: uid(), name: 'Ingredients', ingredients: lines.map((l) => ingredientFromLine(l)) });
  for (const text of rec?.steps.length ? rec.steps : ['']) blocks.push({ type: 'step', id: uid(), text, ingredientIds: [] });
  const str = (n: number | undefined, fallback: string) => (n === undefined ? fallback : String(n));
  return {
    ...d,
    title: rec?.title || r.video?.title || d.title,
    baseServings: str(rec?.servings, d.baseServings),
    prepMinutes: str(rec?.prepMinutes, d.prepMinutes),
    cookMinutes: str(rec?.cookMinutes, d.cookMinutes),
    sourceUrl: r.source.url ?? d.sourceUrl,
    blocks,
  };
}

/** The Sage's tidied recipe into the draft, like an import; a riddle the cook already wrote is kept. */
export function applyTidy(d: EditorDraft, r: TidiedRecipe): EditorDraft {
  const next = applyImport(d, { ok: true, source: { type: 'original' }, recipe: r });
  return { ...next, riddle: (d.riddle ?? '').trim() ? d.riddle : (r.riddle ?? d.riddle ?? '') };
}

const TIDY_ERRORS: Record<TidyError | 'unreachable' | 'stopped', string> = {
  stopped: '',
  bad_request: 'Paste some recipe text first.',
  too_long: 'That text is too long for the Sage. Paste just the recipe part.',
  unauthorized: 'The Sage could not confirm who you are. Reload the page and try again.',
  limit: "You've used today's Sage tidy-ups. Try again tomorrow, or type the recipe below.",
  not_configured: "The Sage isn't switched on for this site yet. Type the recipe below.",
  ai_failed: "The Sage couldn't make a recipe from that text. Try again, or type it below.",
  unreachable: "Couldn't reach the Sage. Check your connection.",
};

export const tidyErrorMessage = (error: TidyError | 'unreachable' | 'stopped') => TIDY_ERRORS[error];

const IMPORT_ERRORS: Record<ImportError | 'unreachable', string> = {
  bad_url: "That isn't a web link.",
  not_html: "That link isn't a web page.",
  no_recipe: "Couldn't find a recipe on that page.",
  too_large: 'That page is too large to read.',
  timeout: "The site didn't answer in time.",
  fetch_failed: "The site didn't let us read the page.",
  unreachable: "Couldn't reach the importer. Check your connection.",
};

/** Why the import failed, and the way on: typing it in (the link is kept as the source unless it wasn't a link). */
export function importErrorMessage(error: ImportError | 'unreachable', status?: number): string {
  const why = error === 'fetch_failed' && status ? `The site didn't let us read the page (error ${status}).` : IMPORT_ERRORS[error];
  return `${why} Type the recipe below${error === 'bad_url' ? '.' : '; the link is saved as its source.'}`;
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
