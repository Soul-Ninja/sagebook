// Client-side validation only: never import from functions/ (10 ms CPU ceiling).
// Types in src/types/recipe.ts stay the source of truth; each `z.ZodType<T>` annotation makes tsc fail if a schema drifts from its type.
import { z } from 'zod';
import type {
  Block,
  CookEvent,
  Cookbook,
  Ingredient,
  Recipe,
  RecipeDraft,
  ShareGrant,
  Timestamp,
  User,
} from '../types/recipe';

const id = z.string().trim().min(1);
const text = z.string().trim().min(1, 'Required');
const minutes = z.number().int().nonnegative();
const seconds = z.number().nonnegative();

export const timestampSchema: z.ZodType<Timestamp> = z.object({
  seconds: z.number().int(),
  nanoseconds: z.number().int().min(0).max(999_999_999),
});

export const userSchema: z.ZodType<User> = z.object({
  uid: id,
  displayName: z.string().nullable(),
  email: z.string().nullable(),
  photoURL: z.string().nullable(),
  isAnonymous: z.boolean(),
  createdAt: timestampSchema,
});

const shareGrantSchema: z.ZodType<ShareGrant> = z.object({
  role: z.enum(['viewer', 'collaborator']),
  createdAt: timestampSchema,
});

export const cookbookSchema: z.ZodType<Cookbook> = z.object({
  id,
  ownerId: id,
  title: text,
  description: z.string(),
  visibility: z.enum(['private', 'shared', 'public']),
  collaboratorIds: z.array(id),
  // 22 chars = 16 random bytes in base64url, the ≥128-bit floor.
  shareTokens: z.record(z.string().min(22), shareGrantSchema),
});

export const ingredientSchema: z.ZodType<Ingredient> = z.object({
  id,
  qty: z.number().nonnegative().nullable(),
  unit: z.string().trim().min(1).nullable(),
  name: text,
  canonicalId: z.string().trim().min(1).optional(),
  scaleMode: z.enum(['linear', 'dampened', 'discrete', 'leavening', 'fixed']),
  scaleMax: z.number().positive().optional(),
  scaleConvergence: z.number().positive().optional(), // k ≤ 0 would make dampened shrink as f grows
  scaleExponent: z.number().positive().max(1).optional(), // > 1 would down-scale below linear
  tasteTags: z.array(z.enum(['heat', 'richness', 'aromatic'])).optional(),
});

export const blockSchema: z.ZodType<Block> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ingredient_group'), id, name: text, ingredients: z.array(ingredientSchema) }),
  z.object({
    type: z.literal('step'),
    id,
    text,
    ingredientIds: z.array(id).optional(),
    timerSeconds: z.number().int().positive().optional(),
  }),
  z
    .object({
      type: z.literal('video_clip'),
      id,
      youtubeId: z.string().regex(/^[\w-]{11}$/, 'Not a YouTube video ID'),
      startTime: seconds.optional(),
      endTime: seconds.optional(),
    })
    .refine((b) => b.startTime === undefined || b.endTime === undefined || b.endTime > b.startTime, {
      message: 'End must be after start',
      path: ['endTime'],
    }),
  z.object({ type: z.enum(['note', 'taste_tip']), id, text }),
]);

const recipeFields = z.object({
  id,
  cookbookId: id,
  authorId: id,
  title: text,
  baseServings: z.number().positive(),
  prepMinutes: minutes,
  cookMinutes: minutes,
  makeAheadHours: z.number().nonnegative(),
  holdsWell: z.boolean(),
  source: z.object({
    type: z.enum(['youtube', 'url', 'original']),
    url: z.url().optional(),
    startTime: seconds.optional(),
  }),
  forkedFrom: z.object({ recipeId: id, authorId: id }).optional(),
  blocks: z.array(blockSchema),
  canonicalIds: z.array(z.string().min(1)),
  scalingProfile: z.partialRecord(z.enum(['heat', 'richness', 'aromatic']), z.number().positive()).optional(),
  photoUrl: z.url().regex(/^https:\/\/res\.cloudinary\.com\//, 'Photo must be a Cloudinary upload').optional(),
  deleted: z.boolean().optional(),
});

// Steps reference ingredients by ID (single source of truth); every reference must resolve.
function stepRefsResolve(r: { blocks: Block[] }, ctx: z.RefinementCtx) {
  const known = new Set(r.blocks.flatMap((b) => (b.type === 'ingredient_group' ? b.ingredients.map((i) => i.id) : [])));
  r.blocks.forEach((b, bi) => {
    if (b.type !== 'step') return;
    b.ingredientIds?.forEach((ref, ri) => {
      if (!known.has(ref)) {
        ctx.addIssue({ code: 'custom', message: `Unknown ingredient "${ref}"`, path: ['blocks', bi, 'ingredientIds', ri] });
      }
    });
  });
}

/** Editor validation before save (no updatedAt: the save stamps server time). */
export const recipeDraftSchema: z.ZodType<RecipeDraft> = recipeFields.superRefine(stepRefsResolve);

/** A stored recipe, e.g. inside a backup file. */
export const recipeSchema: z.ZodType<Recipe> = recipeFields
  .extend({ updatedAt: timestampSchema })
  .superRefine(stepRefsResolve);

export const cookEventSchema: z.ZodType<CookEvent> = z.object({
  id,
  ownerId: id,
  name: text,
  type: z.enum(['party', 'wedding', 'gathering']),
  guestCount: z.number().int().positive(),
  menuItems: z.array(
    z
      .object({
        recipeId: id.optional(),
        inspiration: z.object({ title: text, venue: z.string().optional(), notes: z.string().optional() }).optional(),
        course: text,
        servingsPerGuest: z.number().positive(),
      })
      .refine((m) => (m.recipeId === undefined) !== (m.inspiration === undefined), {
        message: 'A menu item needs exactly one of recipeId or inspiration',
      }),
  ),
  prepSchedule: z.array(z.object({ recipeId: id, label: text, hoursBeforeEvent: z.number().nonnegative() })),
});

/** "Download my data" file. Bump `version` (and add a migration) whenever the shape changes. */
export const backupSchema = z.object({
  version: z.literal(1),
  exportedAt: z.iso.datetime(),
  user: userSchema,
  cookbooks: z.array(cookbookSchema),
  recipes: z.array(recipeSchema),
  events: z.array(cookEventSchema),
});
export type Backup = z.infer<typeof backupSchema>;

/** Never trust a user-picked file: JSON.parse output goes through the schema before touching Firestore. */
export function parseBackup(json: string) {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { success: false as const, error: new z.ZodError([{ code: 'custom', message: 'File is not valid JSON', path: [], input: json }]) };
  }
  return backupSchema.safeParse(raw);
}
