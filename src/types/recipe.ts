// Firestore document shapes — see docs/ARCHITECTURE.md §2.

// shortcut: structural subset of firebase/firestore Timestamp so types compile before Firebase is installed; swap for the real import in Step 2.
export interface Timestamp {
  seconds: number;
  nanoseconds: number;
}

// users/{uid}
export interface User {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  isAnonymous: boolean;
  createdAt: Timestamp;
}

// cookbooks/{cookbookId}
export type Visibility = 'private' | 'shared' | 'public';
export type ShareRole = 'viewer' | 'collaborator';

export interface ShareGrant {
  role: ShareRole;
  createdAt: Timestamp;
}

export interface Cookbook {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  visibility: Visibility;
  collaboratorIds: string[];
  /** Keyed by ≥128-bit random token; delete the key to revoke. */
  shareTokens: Record<string, ShareGrant>;
}

/** cookbooks/{cookbookId}/public/{token} — the token lives in the path, never in a `where`. */
export type PublicShareDoc = ShareGrant;

// Ingredients & blocks
export type ScaleMode = 'linear' | 'dampened' | 'discrete' | 'leavening' | 'fixed';
export type TasteTag = 'heat' | 'richness' | 'aromatic';

export interface Ingredient {
  id: string; // stable ID referenced by step blocks
  qty: number | null; // null = "to taste"
  unit: string | null; // canonical unit (g, ml, tsp, cup, piece...)
  name: string; // display name as written
  canonicalId?: string; // e.g. "garlic" — shopping list merge & search
  scaleMode: ScaleMode;
  scaleMax?: number; // q_max asymptote for 'dampened' when f >= 1
  scaleConvergence?: number; // k rate for 'dampened' when f >= 1
  scaleExponent?: number; // explicit exponent for 'dampened' when f < 1
  tasteTags?: TasteTag[];
}

export interface IngredientGroupBlock {
  type: 'ingredient_group';
  id: string;
  name: string;
  ingredients: Ingredient[];
}

export interface StepBlock {
  type: 'step';
  id: string;
  text: string;
  ingredientIds?: string[];
  timerSeconds?: number;
}

export interface VideoClipBlock {
  type: 'video_clip';
  id: string;
  youtubeId: string;
  startTime?: number; // seconds
  endTime?: number; // seconds
}

export interface NoteBlock {
  type: 'note' | 'taste_tip';
  id: string;
  text: string;
}

export type Block = IngredientGroupBlock | StepBlock | VideoClipBlock | NoteBlock;

// recipes/{recipeId}
export interface RecipeSource {
  type: 'youtube' | 'url' | 'original';
  url?: string;
  startTime?: number;
}

/**
 * The recipe's saved default taste: where the Heat/Richness/Aromatic sliders start (1 = unchanged).
 * A cook's own slider moves are device-local view state and never written back here.
 */
export type ScalingProfile = Partial<Record<TasteTag, number>>;

export interface Recipe {
  id: string;
  cookbookId: string;
  authorId: string;
  title: string;
  /** Optional rhyme or tagline shown on the recipe card. */
  riddle?: string;
  baseServings: number;
  prepMinutes: number;
  cookMinutes: number;
  makeAheadHours: number;
  holdsWell: boolean;
  source: RecipeSource;
  forkedFrom?: { recipeId: string; authorId: string };
  /** Ordered; ingredients live only in ingredient_group blocks. */
  blocks: Block[];
  /** Denormalized from blocks for array-contains filtering. */
  canonicalIds: string[];
  scalingProfile?: ScalingProfile;
  /** Cloudinary secure_url of the dish photo (from src/services/images.ts). */
  photoUrl?: string;
  deleted?: boolean; // soft-delete tombstone
  /** Shared with the world: posts/{id} holds its public copy. Absent = private. Set only by publish/unpublish. */
  published?: true;
  /** Server time of the last write; set on every save, never by the form. */
  updatedAt: Timestamp;
}

/** What the editor validates before saving: the save stamps updatedAt with server time. */
export type RecipeDraft = Omit<Recipe, 'updatedAt'>;

// profiles/{uid} — public, unlike users/{uid} (which holds the email)
export interface Profile {
  displayName: string;
  bio?: string;
  photoUrl?: string; // Cloudinary
  createdAt: Timestamp;
}

/** What the cook types; createdAt is stamped by the first save. */
export type ProfileDraft = Omit<Profile, 'createdAt'>;

/** posts/{recipeId}: the public copy of a published recipe, kept equal to it by the rules. */
export interface Post extends Omit<Recipe, 'cookbookId' | 'deleted' | 'published'> {
  authorName: string;
  authorPhoto?: string;
  publishedAt: Timestamp;
  /** Set by an admin only. */
  hidden: boolean;
}

// posts/{recipeId}/replies/{uid}_{0-9}
export interface Reply {
  id: string;
  authorId: string;
  text: string;
  /** The reply it answers. */
  to?: string;
  createdAt: Timestamp;
}
/** Same numbers as in firestore.rules. */
export const REPLY_MAX = 500;
export const REPLIES_EACH = 10;

// reports/{postId}_{uid}
export type ReportReason = 'spam' | 'not_food' | 'offensive' | 'copied' | 'other';

/** limits/{uid}: how many recipes the cook has published since `since`. */
export interface PublishLimit {
  postId: string;
  at: Timestamp;
  since: Timestamp;
  count: number;
}

// events/{eventId}
export type EventType = 'party' | 'wedding' | 'gathering';

export interface MenuItem {
  recipeId?: string;
  inspiration?: { title: string; venue?: string; notes?: string };
  course: string;
  servingsPerGuest: number;
}

export interface PrepTask {
  recipeId: string;
  label: string;
  hoursBeforeEvent: number;
}

export interface CookEvent {
  id: string;
  ownerId: string;
  name: string;
  type: EventType;
  guestCount: number;
  menuItems: MenuItem[];
  prepSchedule: PrepTask[];
}
