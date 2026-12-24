// Kitchen World (Phase 5): what a published recipe shows to strangers. Pure; writes are in services/world.ts.
import { starterCopy } from '@/data/starters';
import type { Post, Recipe, RecipeDraft, RecipeSource } from '@/types/recipe';

/**
 * Sharing exists only in local development until moderation, reports and the Terms/Privacy pages ship
 * (PROJECT.md 5D) and the new firestore.rules are deployed. Flip this to `true` at launch.
 */
export const WORLD_OPEN: boolean = import.meta.env.DEV;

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
