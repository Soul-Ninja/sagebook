// Client-side validation only: never import from functions/ (10 ms CPU ceiling).
// Types in src/types/recipe.ts stay the source of truth; each `z.ZodType<T>` annotation makes tsc fail if a schema drifts from its type.
import { z } from 'zod';
import {
  REPLY_MAX,
  type Reply,
} from '../types/recipe';
import type {
  Block,
  CookEvent,
  Cookbook,
  Ingredient,
  Profile,
  Post,
  ProfileDraft,
  Recipe,
  RecipeDraft,
  ShareGrant,
  Timestamp,
  User,
} from '../types/recipe';

// Every limit below mirrors firestore.rules, so a form that passes Zod never fails the rules with "permission denied".
// tests/firestore.rules.test.ts writes Zod's boundary values through the emulator to catch drift.
// Zod counts UTF-16 units, the rules count characters, so Zod is never looser than the rules.

/** Firestore document ID: no '/' (IDs are interpolated into rule paths), at most 128 chars. Never trimmed. */
const id = z.string().regex(/^[^/]{1,128}$/, 'Invalid ID');
const text = (max: number) => z.string().trim().min(1, 'Required').max(max, `At most ${max} characters`);
const minutes = z.number().int().min(0).max(10_080, 'At most 7 days'); // whole minutes, up to a week
const seconds = z.number().nonnegative();
const httpUrl = z.url({ protocol: /^https?$/ }).max(2048);
const cloudinaryUrl = z
  .url({ protocol: /^https$/, hostname: /^res\.cloudinary\.com$/, error: 'Photo must be a Cloudinary upload' })
  .max(2048);

export const timestampSchema: z.ZodType<Timestamp> = z.object({
  seconds: z.number().int(),
  nanoseconds: z.number().int().min(0).max(999_999_999),
});

export const userSchema: z.ZodType<User> = z.object({
  uid: id,
  displayName: z.string().max(100).nullable(),
  email: z.string().max(254).nullable(),
  photoURL: httpUrl.nullable(),
  isAnonymous: z.boolean(),
  createdAt: timestampSchema,
});

const profileFields = z.object({
  displayName: text(60),
  bio: z.string().trim().max(280, 'At most 280 characters').optional(),
  photoUrl: cloudinaryUrl.optional(),
});
export const profileDraftSchema: z.ZodType<ProfileDraft> = profileFields;
export const profileSchema: z.ZodType<Profile> = profileFields.extend({ createdAt: timestampSchema });

const shareGrantSchema: z.ZodType<ShareGrant> = z.object({
  role: z.enum(['viewer', 'collaborator']),
  createdAt: timestampSchema,
});

export const cookbookSchema: z.ZodType<Cookbook> = z
  .object({
    id,
    ownerId: id,
    title: text(120),
    description: z.string().max(2000),
    visibility: z.enum(['private', 'shared', 'public']),
    collaboratorIds: z.array(id).max(50, 'At most 50 collaborators'),
    // 22+ chars of base64url = at least 16 random bytes, the ≥128-bit floor.
    shareTokens: z
      .record(z.string().regex(/^[A-Za-z0-9_-]{22,64}$/, 'Invalid share token'), shareGrantSchema)
      .refine((t) => Object.keys(t).length <= 20, 'At most 20 share links'),
  })
  .refine((c) => !c.collaboratorIds.includes(c.ownerId), {
    message: 'The owner is not a collaborator',
    path: ['collaboratorIds'],
  });

export const ingredientSchema: z.ZodType<Ingredient> = z.object({
  id,
  qty: z.number().nonnegative().nullable(),
  unit: z.string().trim().min(1).nullable(),
  name: text(200),
  canonicalId: z.string().trim().min(1).optional(),
  scaleMode: z.enum(['linear', 'dampened', 'discrete', 'leavening', 'fixed']),
  scaleMax: z.number().positive().optional(),
  scaleConvergence: z.number().positive().optional(), // k ≤ 0 would make dampened shrink as f grows
  scaleExponent: z.number().positive().max(1).optional(), // > 1 would down-scale below linear
  tasteTags: z.array(z.enum(['heat', 'richness', 'aromatic'])).optional(),
});

export const blockSchema: z.ZodType<Block> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ingredient_group'), id, name: text(200), ingredients: z.array(ingredientSchema) }),
  z.object({
    type: z.literal('step'),
    id,
    text: text(5000),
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
  z.object({ type: z.enum(['note', 'taste_tip']), id, text: text(5000) }),
]);

const recipeFields = z.object({
  id,
  cookbookId: id,
  authorId: id,
  title: text(200),
  riddle: z.string().trim().max(280, 'At most 280 characters').optional(),
  baseServings: z.number().positive().max(1000),
  prepMinutes: minutes,
  cookMinutes: minutes,
  makeAheadHours: z.number().min(0).max(720, 'At most 30 days'),
  holdsWell: z.boolean(),
  source: z.object({
    type: z.enum(['youtube', 'url', 'original']),
    url: httpUrl.optional(),
    startTime: seconds.max(86_400).optional(),
  }),
  forkedFrom: z.object({ recipeId: id, authorId: id }).optional(),
  blocks: z.array(blockSchema).max(200, 'At most 200 blocks'),
  canonicalIds: z.array(z.string().min(1)).max(300),
  scalingProfile: z
    .partialRecord(z.enum(['heat', 'richness', 'aromatic']), z.number().positive().max(100))
    .optional(),
  photoUrl: cloudinaryUrl.optional(),
  deleted: z.boolean().optional(),
  published: z.literal(true).optional(),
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

/** A stranger's post, checked before it is shown: the rules can't validate what is inside `blocks`. */
export const postSchema: z.ZodType<Post> = recipeFields
  .omit({ cookbookId: true, deleted: true, published: true })
  .extend({
    authorName: text(60),
    authorPhoto: cloudinaryUrl.optional(),
    publishedAt: timestampSchema,
    updatedAt: timestampSchema,
    hidden: z.boolean(),
  })
  .superRefine(stepRefsResolve);

export const replySchema: z.ZodType<Reply> = z.object({ id, authorId: id, text: text(REPLY_MAX), to: id.optional(), createdAt: timestampSchema });

export const cookEventSchema: z.ZodType<CookEvent> = z.object({
  id,
  ownerId: id,
  name: text(200),
  type: z.enum(['party', 'wedding', 'gathering']),
  guestCount: z.number().int().min(1).max(10_000),
  menuItems: z
    .array(
      z
        .object({
          recipeId: id.optional(),
          inspiration: z
            .object({ title: text(200), venue: z.string().max(200).optional(), notes: z.string().max(2000).optional() })
            .optional(),
          course: text(100),
          servingsPerGuest: z.number().positive(),
        })
        .refine((m) => (m.recipeId === undefined) !== (m.inspiration === undefined), {
          message: 'A menu item needs exactly one of recipeId or inspiration',
        }),
    )
    .max(100, 'At most 100 menu items'),
  prepSchedule: z
    .array(z.object({ recipeId: id, label: text(200), hoursBeforeEvent: z.number().nonnegative() }))
    .max(500),
});

/** "Download my data" file. Bump `version` (and add a migration) whenever the shape changes. */
export const backupSchema = z.object({
  version: z.literal(1),
  exportedAt: z.iso.datetime(),
  user: userSchema,
  profile: profileSchema.optional(), // the public cook profile, once there is one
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
