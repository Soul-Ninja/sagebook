// Kitchen World (Phase 5): what a published recipe shows to strangers. Pure; writes are in services/world.ts.
import { starterCopy } from '@/data/starters';
import type { Post, PublishLimit, Recipe, RecipeDraft, RecipeSource } from '@/types/recipe';

/** Public address on the Terms and Privacy pages. */
export const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL ?? '';

/**
 * Always on in local development. On the live site it needs VITE_WORLD_OPEN=true and a contact address,
 * after the launch checklist in docs/DEVELOPMENT.md (rules and indexes deployed first).
 */
export const WORLD_OPEN: boolean = import.meta.env.DEV || (import.meta.env.VITE_WORLD_OPEN === 'true' && CONTACT_EMAIL !== '');

/** Same number as in firestore.rules (limits/{uid}). */
export const SHARES_PER_DAY = 20;
const DAY_MS = 86_400_000;

/** The next publish: how many that makes, and whether a new day's window starts. null = none left today. */
export function nextPublish(last: PublishLimit | undefined, now: number): { count: number; newWindow: boolean } | null {
  if (!last || now > last.since.seconds * 1000 + DAY_MS) return { count: 1, newWindow: true };
  return last.count < SHARES_PER_DAY ? { count: last.count + 1, newWindow: false } : null;
}

/**
 * The recipe fields copied into posts/{id}. The cookbook stays private.
 * `missing` stands in for optional fields the recipe doesn't have: deleteField() when updating a post.
 */
export function postSnapshot(r: RecipeDraft, missing?: unknown) {
  return {
    id: r.id,
    authorId: r.authorId,
    title: r.title,
    riddle: r.riddle ?? missing,
    baseServings: r.baseServings,
    prepMinutes: r.prepMinutes,
    cookMinutes: r.cookMinutes,
    makeAheadHours: r.makeAheadHours,
    holdsWell: r.holdsWell,
    source: r.source,
    blocks: r.blocks,
    canonicalIds: r.canonicalIds,
    scalingProfile: r.scalingProfile ?? missing,
    photoUrl: r.photoUrl ?? missing,
    forkedFrom: r.forkedFrom ?? missing, // credit for the cook it was saved from
  };
}

/** A post in the shape the recipe screens read. It belongs to no cookbook of this cook's. */
export const postAsRecipe = (post: Post): Recipe => ({ ...post, cookbookId: '' });

/** A shared recipe as this cook's own private one. Only recipe fields cross over; the credit points at the post. */
export function forkCopy(post: Post, id: string, authorId: string, cookbookId: string): RecipeDraft {
  const source = { ...postSnapshot(postAsRecipe(post)), cookbookId: '', updatedAt: post.updatedAt } as Recipe;
  return { ...starterCopy(source, id, authorId, cookbookId), forkedFrom: { recipeId: post.id, authorId: post.authorId } };
}

/** A smaller copy of a Cloudinary photo, made once and cached by Cloudinary. */
export const thumbUrl = (url: string, width: number) => url.replace('/image/upload/', `/image/upload/c_limit,w_${width},q_auto/`);

/** "Adapted from <site>" for a recipe that came from a link; null for the cook's own. */
export function adaptedFrom(source: RecipeSource): { site: string; url: string } | null {
  if (!source.url) return null;
  try {
    return { site: new URL(source.url).hostname.replace(/^www\./, ''), url: source.url };
  } catch {
    return null;
  }
}
