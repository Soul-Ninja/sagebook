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

/** Taste slider multipliers applied to ingredients with a matching tasteTag (1 = unchanged). */
export type ScalingProfile = Partial<Record<TasteTag, number>>;

export interface Recipe {
  id: string;
  cookbookId: string;
  authorId: string;
  title: string;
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
  deleted?: boolean; // soft-delete tombstone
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
