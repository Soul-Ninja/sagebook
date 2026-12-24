// Kitchen World (Phase 5): what a published recipe shows to strangers. Pure; writes are in services/world.ts.
import type { RecipeDraft, RecipeSource } from '@/types/recipe';

/**
 * Sharing exists only in local development until moderation, reports and the Terms/Privacy pages ship
 * (PROJECT.md 5D) and the new firestore.rules are deployed. Flip this to `true` at launch.
 */
export const WORLD_OPEN: boolean = import.meta.env.DEV;

/**
 * The recipe fields copied into posts/{id}. The cookbook and fork history stay private.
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
  };
}

/** "Adapted from <site>" for a recipe that came from a link; null for the cook's own. */
export function adaptedFrom(source: RecipeSource): { site: string; url: string } | null {
  if (!source.url) return null;
  try {
    return { site: new URL(source.url).hostname.replace(/^www\./, ''), url: source.url };
  } catch {
    return null;
  }
}
