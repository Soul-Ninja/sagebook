# Architecture Reference

## 1. System Overview

```mermaid
flowchart LR
    PWA["React PWA (Cloudflare Pages)"] <-->|"Offline cache + real-time sync"| FS["Cloud Firestore (Spark)"]
    PWA -->|"signInWithPopup / Anonymous"| Auth["Firebase Auth + Identity Platform"]
    PWA -->|"/api/import"| Fn["Pages Function (10 ms CPU limit)"]
    Fn -->|"Fetch JSON-LD / YouTube"| Web["External Recipe URLs"]
    PWA -->|"Compressed JPEG + fixed preset"| Cloud["Cloudinary Free"]
```

---

## 2. Firestore Data Model

### Collections
- **`users/{uid}`**: `uid`, `displayName`, `email`, `photoURL`, `isAnonymous`, `createdAt`
- **`cookbooks/{cookbookId}`**:
  - `id`, `ownerId`, `title`, `description`, `visibility` (`'private' | 'shared' | 'public'`)
  - `collaboratorIds: string[]`
  - `shareTokens: Record<string, { role: 'viewer' | 'collaborator'; createdAt: Timestamp }>` (≥128-bit random tokens; delete key to revoke)
- **`cookbooks/{cookbookId}/public/{token}`**:
  - Token-addressed share grant document so Firestore rules can authorize `get()` via the `{token}` path wildcard.
- **`recipes/{recipeId}`**:
  - `id`, `cookbookId`, `authorId`, `title`, `baseServings`, `prepMinutes`, `cookMinutes`, `makeAheadHours`, `holdsWell`
  - `source`: `{ type: 'youtube' | 'url' | 'original'; url?: string; startTime?: number }`
  - `forkedFrom?: { recipeId: string; authorId: string }`
  - `blocks`: ordered array of content blocks
  - `canonicalIds: string[]` (indexed for ingredient-level filtering)
  - `scalingProfile?: Partial<Record<TasteTag, number>>` — the recipe's saved default taste (where the sliders start, 1 = unchanged). A cook's own slider moves and chosen servings are device-local view state and are never written back.
  - `photoUrl?: string` (Cloudinary `secure_url` from `src/services/images.ts`; rules accept only `https://res.cloudinary.com/…`)
  - `riddle?: string` (≤ 280 chars): optional rhyme or tagline shown on the recipe card and in the recipe's sticky note
  - `deleted?: boolean` (soft-delete tombstone)
  - `published?: true` (absent = private): the recipe has a public copy in `posts/{id}`. Only its author sets or removes it, in the same batch that creates or deletes the post, so every save and delete knows (even offline) that a public copy must change too. Never together with `deleted`.
  - `updatedAt: Timestamp` — server time of the last write (`serverTimestamp()` on every create and update; rules require `== request.time`). Powers "recently edited" sorting. Editor forms validate a `RecipeDraft` (no `updatedAt`) with `recipeDraftSchema`; stored/backup recipes use `recipeSchema`.
- **`profiles/{uid}`** *(Phase 5)*: `displayName` (≤ 60), `bio?` (≤ 280), `photoUrl?` (Cloudinary), `createdAt`. Public, so it never holds the email (that is `users/{uid}`).
- **`posts/{recipeId}`** *(Phase 5)*: the public copy of a published recipe (`postSnapshot()` in `src/lib/world.ts`: everything except `cookbookId`, `deleted`, `published`; `forkedFrom` is kept as credit) plus `authorName`, `authorPhoto?`, `publishedAt`, `updatedAt`, `hidden`.
  - **`likes/{uid}`** and **`saves/{uid}`**: `{ createdAt }`, one document per account, counted with `count()` (1 read per 1,000). There is no counter field, so nobody can push a number up beyond one per account. Both survive un-publishing, so sharing again brings the numbers back.
  - **`replies/{uid}_{0-9}`**: `authorId`, `text` (1–500), `to?` (the reply it answers), `createdAt`. Anyone reads; writing needs a confirmed account with a cook profile that isn't blocked. The number in the id caps it at ten per cook per recipe without a counter. Never edited; deleted by its writer or the recipe's cook. Names come live from `profiles/{authorId}`, so a renamed or blocked cook changes everywhere. `useReplies()` reads the newest 100, `threadsOf()` groups them. **New replies:** `useCountReplies()` asks for replies newer than the last one looked at on each of the cook's shared recipes (at most 30, on opening and on coming back after 5 minutes), one read per quiet recipe; the result and what was seen stay on the device (`sagebook.replies.{uid}`). The number shows on World in the menu and the World page lists the recipes. Answers to a cook's reply on someone else's recipe aren't counted.
- **`reports/{postId}_{uid}`** *(Phase 5D)*: `postId`, `reporterId`, `reason` (`spam | not_food | offensive | copied | other`), `note` (≤ 500), `createdAt`. One per person per recipe; a report about one reply is `reports/{postId}_{replyId}_{uid}` and carries `replyId`.
- **`blocked/{recipeId or uid}`** *(Phase 5D)*: `at`. Written only by `scripts/moderate.mjs`.
- **`limits/{uid}`** *(Phase 5D)*: `postId`, `at`, `since`, `count`: the cook's publishes in the current day.
- **`events/{eventId}`**:
  - `id`, `ownerId`, `name`, `type` (`'party' | 'wedding' | 'gathering'`), `guestCount`
  - `menuItems`: array of `{ recipeId?: string; inspiration?: { title: string; venue?: string; notes?: string }; course: string; servingsPerGuest: number }`
  - `prepSchedule`: array of `{ recipeId: string; label: string; hoursBeforeEvent: number }`
- **`invites/{inviteId}`** *(optional future add-on)*: `cookbookId`, `email`, `role`, `invitedBy`, `status` (`'pending' | 'accepted'`). Requires an external mail provider.

### Ingredient & Block Shapes
Ingredients live **only** inside `ingredient_group` blocks (single source of truth; no top-level `ingredients` array on `recipes`):

```ts
export type ScaleMode = 'linear' | 'dampened' | 'discrete' | 'leavening' | 'fixed';
export type TasteTag = 'heat' | 'richness' | 'aromatic';

export interface Ingredient {
  id: string;            // stable ID referenced by step blocks
  qty: number | null;    // null = "to taste"
  unit: string | null;   // canonical unit (g, ml, tsp, cup, piece...)
  name: string;          // display name as written
  canonicalId?: string;  // e.g. "garlic" — used for shopping list merge & search
  scaleMode: ScaleMode;
  scaleMax?: number;           // q_max asymptote for 'dampened' when f >= 1
  scaleConvergence?: number;   // k rate for 'dampened' when f >= 1
  scaleExponent?: number;      // explicit exponent for 'dampened' when f < 1
  tasteTags?: TasteTag[];
}
```

Ordered recipe blocks:
- `ingredient_group`: Named group (e.g., *Marinade*, *Sauce*) containing `Ingredient[]`.
- `step`: Instruction text + optional `ingredientIds: string[]` + optional inline timer `timerSeconds`.
- `video_clip`: YouTube video ID + optional `startTime` / `endTime`.
- `note` / `taste_tip`: Personal tweaks and batch/taste-check notes.

TypeScript shapes live in `src/types/recipe.ts` (the Firestore event type is `CookEvent` to avoid clashing with the DOM `Event`).

### Validation & Backup File (`src/schemas/recipe.ts`)
- **Zod 4, client-side only.** Used to validate recipe/block forms before writing to Firestore and to validate imported backup files. **Never** import it from `functions/` (10 ms CPU ceiling).
- Each schema is annotated `z.ZodType<T>` against `src/types/recipe.ts`, so `tsc` fails if schema and type drift apart. The types stay the source of truth.
- **Limits mirror `firestore.rules`** (string lengths, number ranges, list sizes, URL protocol/host, ID pattern), so a form that passes Zod never hits a rules "permission denied". The "Zod and rules agree on limits" block in `tests/firestore.rules.test.ts` writes Zod's maximums through the emulator (must pass) and one-step-over values (must fail both); change a limit in both files together. Zod counts UTF-16 units and the rules count characters, so Zod is never the looser side. Fields inside `blocks`, `menuItems` and `prepSchedule` that rules can't inspect get Zod-only caps (step/note text 5000, names/titles 200).
- IDs use the rules' pattern (`^[^/]{1,128}$`) and are never trimmed.
- Rules beyond the types: non-blank titles/names; `baseServings > 0`; whole minutes; `qty ≥ 0` or `null`; `scaleConvergence > 0`; `0 < scaleExponent ≤ 1`; every step `ingredientIds` entry must resolve to an ingredient in the same recipe; video `endTime > startTime` and an 11-char YouTube ID; a menu item has exactly one of `recipeId` / `inspiration`; share-token keys ≥ 22 chars (128-bit floor).
- Unknown keys are stripped, not rejected, so stray fields in a backup never reach Firestore.
- **"Download my data" format:**
  ```ts
  { version: 1; exportedAt: string /* ISO 8601 */; user: User; cookbooks: Cookbook[]; recipes: Recipe[]; events: CookEvent[] }
  ```
  Timestamps serialize as `{ seconds, nanoseconds }`. Any other `version` is rejected: bump it and add a migration whenever the shape changes. `parseBackup(json)` never throws; invalid JSON returns a "File is not valid JSON" issue.
- Not validated by the schema: that `canonicalIds` matches the blocks; derive it from the blocks on save instead.

---

## 3. Security Rules & Auth Model

### Why `shareToken` Lives in the Document Path
Firestore security rules cannot inspect `where`-clause values (`request.query` has no filter values). Querying `cookbooks where shareToken == X` cannot be securely authorized. Instead:
- Tokens are generated with ≥128 bits of entropy (`crypto.randomUUID()` or 16 random bytes).
- Grants are stored in `cookbooks/{cookbookId}/public/{token}` and mirrored in `cookbooks/{cookbookId}.shareTokens[token]` for revocation:
  ```text
  match /cookbooks/{cookbookId}/public/{token} {
    allow get: if get(/databases/$(database)/documents/cookbooks/$(cookbookId))
                  .data.shareTokens[token] != null;
  }
  ```
- Every `list` query must include an authorization-provable filter (e.g., `where('collaboratorIds', 'array-contains', request.auth.uid)`).
- Rules always check UIDs (`ownerId`, `collaboratorIds`, `{token}`), never email arrays.

### `firestore.rules` (prototype — review before launch)
The header of `firestore.rules` lists every allowed query; anything else is rejected.
- **Default deny** at the root; every collection requires sign-in (anonymous counts).
- **`users`**: owner-only get/write (holds email). `isAnonymous` must match the token's sign-in provider; `createdAt == request.time` and immutable.
- **`cookbooks`**: read by owner or collaborator (`ownerId ==` / `collaboratorIds array-contains` queries). Only the owner writes; `id`/`ownerId` immutable; owner can't be in `collaboratorIds`.
- **`cookbooks/{id}/public/{token}`**: `get` only, allowed while `token` is a key of the parent's `shareTokens`. The owner creates a grant in the same batch as its `shareTokens` entry (`getAfter`); no updates; revoke by deleting the key.
- **`recipes`**: read by the author or a member of the recipe's cookbook (`authorId ==` or `cookbookId ==` queries). Create needs membership of the target cookbook (`getAfter`, so restore/merge batches work) and starts live. Author or members may update; `id`/`authorId`/`forkedFrom` locked; every write stamps `updatedAt == request.time`. **Moving** (`cookbookId` change): author only, into a cookbook they own or collaborate on (a collaborator can't pull someone's recipe out of a shared cookbook). `photoUrl` must be a Cloudinary URL. **Hard delete is denied**, except a guest's own recipes (account merge); while `deleted: true` only `deleted`, `cookbookId` and `updatedAt` may change (restore or move).
- **`profiles`**: anyone may `get` one, nobody can list them; owner creates and updates.
- **`posts`**: anyone reads while `hidden == false`; the author always reads their own. Writes need a Google-linked author, and every recipe field must equal the recipe's own value after the batch (`getAfter`), so a post can't say anything its recipe doesn't. `authorName`/`authorPhoto` must match the author's profile when written. `publishedAt` and `hidden` never change from a client. A post is deleted only together with un-publishing. Renaming a profile updates the cook's posts 10 per batch (a batch may make 20 rule lookups).
- **`posts/{id}/likes`, `/saves`**: anyone reads (needed by `count()`); each account writes only its own, on a visible post. Liking needs a Google-linked account; saving also counts guests. A like can be taken back, a save can't.
- **Saving a copy (`saveCopy()`)**: a normal private recipe with fresh ids and `forkedFrom: { recipeId, authorId }` pointing at the post. The save count is written separately, so a failed count never costs the cook their copy.
- **Reading posts (`src/hooks/useWorld.ts`)**: `useFeed()` pages 10 at a time by cursor (`hidden == false`, optionally `authorId ==`, newest first) and needs the two composite indexes in `firestore.indexes.json` (the emulator doesn't enforce them, production does). Posts come from strangers and rules can't look inside `blocks`, so every post goes through `postSchema` before it is shown; malformed ones are skipped. Loaded pages stay in memory and the history entry remembers the opened post, so Back returns to the same place.
- **`reports`**: any signed-in visitor (guests too) writes their own on a visible post; clients can never read them.
- **`blocked`**: a post can't be created while its recipe id or its author's uid is here, so stopping and sharing again can't bring a hidden recipe back. A blocked cook's `profiles` document is readable only by them.
- **`limits`**: creating a post requires writing this document in the same batch, for that very recipe, at most 20 times per day window (`SHARES_PER_DAY` in `src/lib/world.ts` must match). Edits aren't limited: offline edits arrive together and refusing them would lose work.
- **`events`**: owner-only.
- **Validation**: strict field allow-lists, types, ranges and string/list size caps on create **and** update. Rules can't loop, so the contents of `blocks`, `canonicalIds`, `collaboratorIds`, `menuItems` and `prepSchedule` are only size-capped and are validated client-side by Zod.
- **Not yet covered (denied)**: `invites`, token holders reading a shared cookbook's recipes, collaborators leaving a cookbook.

### Auth Lifecycle & Account Merge
- **Anonymous durability:** Identity Platform is enabled on Spark with **anonymous auto-clean-up OFF**. Settings displays a "Claim your account" prompt from day one and a dormancy nudge after ~20 days. `ensureSignedIn()` creates the anonymous account on first visit; `shouldNudgeClaim()` is true once an anonymous account is ≥ 20 days old, measured from `metadata.creationTime` (anonymous users never sign in again, so `lastSignInTime` doesn't move).
- **Signing in** (`/signin`, `src/services/account.ts`): Google by popup (never `signInWithRedirect`: it breaks on Safari and phones with a non-Firebase domain) or email and password. Guests can keep using the app. A new account is *linked* to the guest, so the uid and data stay.
- **Account merge:** a guest who signs in to an account that exists brings their live recipes and cookbooks along. They are read while still the guest, stored on the device (`sagebook.move`), copied under ids fixed up front, checked on the server, and only then deleted from the guest account through a second in-memory Firebase connection. A move that is cut off carries on at the next start or reconnect without doubles; sign-out waits for it. A cookbook with a name the account already has joins that one; theirs never change. Drafts, scaler settings and cooking progress on the device follow the new ids. Not brought along: deleted recipes, and events (no screen makes them yet).
- **Confirmed email:** publishing, liking and the Sage's member allowance need `email_verified` (always true with Google); without it an account counts as a guest there. The rules' `hasAccount()` and the Sage's `verifyIdToken()` check the token; `isMember()` is the app's side.
- **Sign-out** clears the Firestore cache, drafts, cooking progress and timers, and leaves a mark (`sagebook.signedOut`): if the next load still finds the old login stored, it is signed out again before anything shows.
- **Offline persistence:** Firestore uses `persistentLocalCache` with `persistentMultipleTabManager` (IndexedDB, shared across tabs).
- **"Download my data" (`downloadMyData()`):** Queries `cookbooks`/`events` by `ownerId` and `recipes` by `authorId` (rules-provable `list` queries), including soft-deleted recipes, and saves a `backupSchema`-shaped JSON file. Cookbooks the user only collaborates on are not included.

---

## 4. Smart Scaling & Unit Engine (`src/engine/`)

Let $f = \text{targetServings} / \text{baseServings}$.

| `scaleMode` | Formula | Use Case |
| :--- | :--- | :--- |
| `linear` | $q_{\text{base}} \cdot f$ | Proteins, grains, vegetables, water |
| `discrete` | $\text{roundPractical}(q_{\text{base}} \cdot f)$ | Cloves of garlic, eggs, onions, bay leaves |
| `leavening` | $q_{\text{base}} \cdot f^{0.8}$ | Baking powder, baking soda, yeast |
| `fixed` | $q_{\text{base}}$ | Pan-greasing oil, frying oil depth, whole cinnamon |
| `dampened` ($f \ge 1$) | $q_{\text{base}} + (q_{\max} - q_{\text{base}})(1 - f^{-k})$ | Salt, chili, strong spices, butter (saturates toward $q_{\max}$) |
| `dampened` ($f < 1$) | $q_{\text{base}} \cdot f^{e}$ (explicitly tested rule) | Small-batch down-scaling |

- **`dampened` defaults & clamps (`scaler.ts`):**
  - Defaults when unset: `scaleMax` = $3 \cdot q_{\text{base}}$, `scaleConvergence` $k = 0.5$, `scaleExponent` $e = 0.8$. With these, the slope at $f = 1$ equals linear's, so `dampened` never exceeds `linear`.
  - `scaleMax` below $q_{\text{base}}$ is raised to $q_{\text{base}}$ (keeps the curve non-decreasing).
  - `scaleExponent` above 1 is capped at 1, so the down-scale result stays within $q_{\text{base}} \cdot f \le q \le q_{\text{base}}$.
  - Known limit: the curve saturates, so at large $f$ (e.g. 100 servings) seasoning stays near `scaleMax`; event-sized batches need a higher explicit `scaleMax`.
- **`discrete` rounding:** Whole units, never rounding a non-zero amount to 0.
- **Taste multipliers:** Heat, Richness, and Aromatic sliders (starting at `recipe.scalingProfile`, adjusted per device) multiply only ingredients matching the corresponding `tasteTags`; multiple tags stack, and multipliers apply before `discrete` rounding.
- **Formatting & minimums (`format.ts`):** `formatAmount(qty, unit)` → display string (`null` → "to taste").
  - `tsp`/`tbsp`/`cup` snap to the nearest of ⅛ ¼ ⅓ ½ ⅔ ¾ ("1½ cups"); counts, `oz`, `lb`, unknown units and unitless amounts snap to quarters ("2½").
  - `g`/`ml`: nearest 1 below 20, 5 below 100, 10 below 1000, then 50. `kg`/`l`: nearest 0.05 below 1, 0.1 below 10, then 1.
  - Practical minimums: a positive amount never shows as 0 (⅛ tsp, ¼ piece, 1 g, 0.05 kg). Plural labels follow the rounded value; unknown units are shown as written.
- **Unit parsing (`units.ts`):** `parseIngredientLine("1½ cups flour, sifted")` → `{ qty: 1.5, unit: 'cup', name: 'flour, sifted' }`. Handles integers, decimals, ASCII and fraction-slash fractions, Unicode vulgar fractions, mixed numbers (`1 1/2`, `1½`), attached units (`200g`), `of`, and "a/an" before a unit (`a pinch of hing`). Ranges keep the lower bound (`2-3` → 2). No amount → `qty: null` ("to taste"); never throws. `UNITS` holds the canonical units (stored in `Ingredient.unit`) with kind, aliases and plural display labels.
- **Classification (`canonical.ts`):** a curated ~45-entry dictionary maps written names to `canonicalId`, default `scaleMode` and `tasteTags` (incl. common Hindi names: jeera, haldi, hing…). Names are normalized (lowercase, notes in parentheses and after commas dropped, plurals folded by `singularKey`); the **longest matching alias wins** ("garlic cloves" → garlic, "cloves" → the spice), ties go to the entry listed first. Unknown names default to `linear` with no `canonicalId`. Deliberately absent: bare "pepper" (bell peppers) and bare "lemon" (whole fruit/zest).
- **Shopping list conversion (`densities.ts`):** Converts weight ↔ volume only when `canonicalId` has a known grams-per-cup entry. Unknown densities are never guessed — both amounts are shown (e.g., `"200 g + 1 cup flour"`).

---

## 5. 10 ms Importer & Media Pipeline

- **Pages Function (`functions/api/import.ts`):** Runs on Workers Free (**10 ms CPU/invocation limit**).
  - Enforces ~8 s fetch timeout and ~2 MB body cap (stream and bail early).
  - **No HTML parser:** Locates `<script type="application/ld+json"` via string slicing, parses JSON candidates (lenient retry for CDATA wrappers and raw newlines), and walks plain objects, arrays, `@graph` and `mainEntity` for `@type` `Recipe` (also `["Recipe", …]` and `http://schema.org/Recipe`). A page over 2 MB is still searched up to the cap, since JSON-LD usually sits in `<head>`.
  - **Contract:** `GET /api/import?url=…` → JSON `{ ok: true, source, recipe?, video? }` or `{ ok: false, error, status? }`, `cache-control: no-store`. `recipe` = `{ title, servings?, prepMinutes?, cookMinutes?, ingredients: string[], steps: string[] }`: raw ingredient lines (the app runs them through `units.ts` + `canonical.ts`), HowToSection/HowToStep flattened, HTML tags and entities removed, ISO 8601 durations in minutes, a lone `totalTime` used as cook time. Errors: `bad_url` 400, `not_html` 415, `no_recipe` 422, `too_large` 413 (cap reached, no recipe before it), `fetch_failed` 502 (`status` = the site's HTTP status), `timeout` 504.
  - **YouTube links** (watch, `youtu.be`, shorts, embed, live, nocookie): no page scrape. The video id and `startTime` (`t=`/`start=`/`#t=`: `90`, `90s`, `1m30s`, `1h2m3s`) come from the URL; with `YOUTUBE_API_KEY` set, title, channel and `description` come from the YouTube Data API v3 (`videos.list`, 1 of 10,000 free units a day, key sent as a header); without it, when the quota is used up, or for a private video, title and channel from oEmbed (a small JSON reply) and no `description`. Returns `source: { type: 'youtube', url, startTime? }` and `video: { youtubeId, title?, author?, thumbnailUrl }`; a private or removed video still imports without title.
  - **Safety:** only `http(s)` URLs on public hostnames (no IP literals, `localhost`, `.local`, `.internal`, credentials or custom ports). No CORS headers, so only the app's own origin can read replies.
  - **CPU (measured in Node, worst case: 2 MB page with the recipe at the very end):** ~2.3 ms UTF-8 decode + ~1 ms search; ~4.6 ms median including Node's JS stream overhead (native in Workers).
  - **App side:** `src/services/importer.ts` calls the Function (offline or a non-JSON reply → `unreachable`); `applyImport()` in `src/lib/editor.ts` fills the editor draft, so imported ingredient lines go through `units.ts` + `canonical.ts` like typed ones. A source link on youtube.com / youtu.be saves as `source.type: 'youtube'`; the clip's start time lives on its `video_clip` block. Flow and messages: `docs/UI-PLAN.md` §3 "Import from a link".
  - **In the app** links go into the Sage's box on `/new` (`readLink` in `useSageChat`). A video's description is searched by `recipeInDescription()` (amounts with units, not just any text; links, hashtags and chapter times dropped) and, if it holds a recipe, rewritten through `/api/sage/tidy`, with the video's title above it for the dish's name; otherwise the clip is added and the cook is asked to paste the recipe. The description itself is never stored.
  - **Instagram, Facebook and TikTok** links are never fetched (captions need a login or a paid service): `socialPost()` in `src/lib/chat.ts` strips the sharer's tracking codes, the link becomes the source, and the Sage asks for the caption, which then goes through `/api/sage/tidy`.
  - UI always offers manual entry if import fails or times out.
- **Media (`src/services/images.ts`):** Compresses dish photos in-browser (~100–200 KB) and uploads to **Cloudinary Free** using a fixed upload preset (no credit card; avoids on-the-fly transformation credit burn).
  - `compressImage()`: canvas re-encode to JPEG (EXIF orientation applied, white background for transparency), longest edge ≤ 1600 px. Lowers quality (0.82 → 0.52) first, then shrinks the size by 25% steps down to 640 px, stopping at the first result ≤ 200 KB (else returns the smallest attempt). No dependency.
  - `uploadImage()`: unsigned `POST https://api.cloudinary.com/v1_1/{cloud}/image/upload` with `upload_preset`; resolves with `secure_url`.

---

### The Sage (Phases 4A–4B, `functions/api/sage/{tidy,ask}.ts`, shared parts in `functions/lib/sage.ts`)
- **Contract:** `POST /api/sage/tidy` with `Authorization: Bearer <Firebase ID token>` and `{ text }` (≤ 12,000 chars) → 200 `text/event-stream` (the model's own stream; headers `x-sage-remaining`, `x-sage-model`) or JSON `{ ok: false, error: bad_request | too_long | unauthorized | limit | not_configured | ai_failed }`.
- **Model:** Workers AI `@cf/meta/llama-4-scout-17b-16e-instruct`, then `@cf/meta/llama-3.3-70b-instruct-fp8-fast` if it fails or hasn't started within 10 s (Workers AI retires models). Temperature 0.2, through the Pages `AI` binding: no API key anywhere. Free allowance: 10,000 neurons/day shared by all users.
- **Why no JSON mode:** it can't stream, and Llama 4 Scout isn't on Cloudflare's JSON-mode list. Measured live 2026-12-25 with it: 20 s for a 4-ingredient recipe, 84 s for 13 ingredients and 11 steps (~7 tokens/s). The model now writes plain labelled lines (`TITLE:`, `INGREDIENTS:`, `- …`, `METHOD:`, `1. …`), which can be read while half-written.
- **Logs:** each attempt logs `sage_tidy` with the model and `ms` (time to its first words).
- **Guards:** the ID token is verified in the Function (RS256 against Google's published JWKs, cached by `max-age`; issuer/audience = the Firebase project; expiry). A per-user daily cap lives in the `SAGE_KV` namespace (`tidy:{uid}:{UTC date}`, 48 h TTL): 10 calls for signed-in users, 3 for guests. KV is eventually consistent, so the cap is a soft cost guard.
- **Trust nothing the model returns:** the Function passes bytes through (CPU budget); `parseTidy()` in `src/lib/tidy.ts` clamps every field to the recipe schema's limits and drops non-recipes, and saving still goes through Zod and the rules. A tidy-up counts toward the cap once the answer starts.
- **Chat contract:** `POST /api/sage/ask` with `{ recipe, messages: [{ role: 'cook' | 'sage', content }], about? }` (≤ 24,000 chars together, last turn the cook's) → the same stream, headers and errors as the tidy-up. `recipe` is the draft in the plain format (`recipeText()` in `src/lib/chat.ts`); only the newest turn carries it. The answer is up to 4 sentences, then, only when the cook asked for a change, a line `RECIPE` and the whole recipe. Own daily counter (`sage-ask:{uid}:{date}`): 30 for signed-in users, 8 for guests. Chat recipes add `EQUIPMENT:`, `TIPS:` and `SWAPS:` after the method; tidy-ups only take `TIPS:` the text itself gives, so nothing is invented. Anything not about food gets the fixed `OFF_TOPIC` sentence, by instruction to the model.
- **Videos and photos** (`listen.ts`, `look.ts`, `youtube.ts`): together 3 a day for signed-in users, 1 for guests (`sage-video:`; `sage-listen:` 5 and 2).
  - **Own file (Add file, empty page only):** `src/services/media.ts` takes 8 stills (768 px JPEG) and the sound (16 kHz mono WAV) out of the video on the device, up to 3 minutes and 200 MB. `POST /api/sage/listen` (body: the WAV, streamed straight to Whisper, no base64, to stay in the CPU budget) → `{ ok: true, text }`; then `POST /api/sage/look` `{ pictures, heard }` → the same stream as the tidy-up. A photo is one picture and no sound. If listening fails, the pictures go alone.
  - **YouTube:** when the description holds no recipe, `POST /api/sage/youtube` `{ id }` has Gemini open the public link (Interactions API, first 15 minutes, `store: false`) and streams its answer; `tokenOf()` reads both shapes. Needs `GEMINI_API_KEY`; answers `not_configured` without it and for visitors in the EEA, UK and Switzerland, where Google's terms allow only the paid plan. Instagram, Facebook and TikTok videos are never downloaded: their terms forbid it.
  - Amounts nobody said or showed end in ", guessed".
- **App side:** `/new` opens with the chat (`SageChat`) beside the recipe as it reads now (`RecipeSheet`); the block form is behind "Edit by hand". The edit page opens in the form with "Change it with the Sage". State lives in `useSageChat`: a pasted recipe on a blank draft goes to `/tidy`, everything else to `/ask`. The messages are kept in memory only.
- **Saved recipes** are searched on the device (`src/lib/cookbook-search.ts`), without AI or a daily question. `cookbookQuestion()` recognises "What can I make with…", "Find my … recipes", "Do I have a recipe for…" and "Find similar recipes"; a condition it can't check ("without", "but", "vegan") goes to the AI, which can't see saved recipes and is told to say so. Ranking: most of the named foods used, then fewest extra ones; at least half must match, and one of them must not be in nearly every dish (salt, oil, onion…). Saved recipes come first and the library fills up the rest. Titles that were shown go along with the next question to the AI, so "make the second one" works. "Ask the Sage" on a recipe page opens `/r/:id/edit?sage`: the chat beside the recipe as it reads, not the form.
- **Changes wait for a yes.** A recipe for an empty page fills the draft. A change to one that is there is a `proposal` in `useSageChat`, shown before and after (`lineDiff()`), with Keep and Discard; further requests build on it, and Save is off until the cook decides. The proposal is in memory only. The newest kept change can be undone until something else is edited.
- **What a change keeps:** `applyChat()` in `src/lib/editor.ts` keeps every unchanged line's scaling choice, step links and timers, plus groups, the cook's notes, clips and planning details; a section missing from the answer is kept. New and reworded steps get `timerSeconds` (`timerIn()`: only when the step names one time, shorter end of a range) and `ingredientIds` (`ingredientThreads()`).
- **Notes, no schema change:** equipment is a `note` starting "Equipment:", swaps a `note` starting "Swaps:", tips are `taste_tip` blocks.
- **Servings without AI:** `servingsAsked()` catches a plain "make it for three" or "double it"; `scaleDraft()` runs the scaler. Amounts a step names right before an ingredient ("2 tbsp oil") scale with it (`scaleStep()` in `src/lib/steps.ts`; the recipe page and Cooking Mode use it too, and the saved text stays as written). The answer lists the steps with any other amount with a "Fix the steps" button that asks the model.
- **Just talking:** `POST /api/sage/chat` takes the same body and answers from `@cf/zai-org/glm-4.7-flash` (thinking off; Llama 4 Scout as backup), about 10 neurons a message instead of 60 to 110. Own counter (`sage-chat:{uid}:{date}`): 100 signed in, 30 guests, written in fives by chance, because free KV allows 1,000 writes a day for everyone. `isTalk()` in `src/lib/chat.ts` picks the messages: only when a recipe is there and it reads as a question or a greeting. When the model answers the single word `RECIPE`, the chat is used up or the model fails, the same message goes to `/ask`.
- **At the limit:** a guest gets a small popup with Sign in, which returns to the same page; an account with an unconfirmed email, which counts as a guest, is sent to confirm it (`limitToLift()` in `src/lib/chat.ts`). Members are told it is back tomorrow.
- **Hinglish and Hindi:** `languageNote()` in `functions/lib/language.ts` asks for the cook's own language right after their words; written recipes stay English, so scaling and search keep working. `servingsAsked()` and `substitutesFor()` also read Hinglish ("4 logo ke liye kar do", "cream ki jagah kya?").
- **Landing page:** `/` (and `/welcome`) is always `pages/Landing.tsx`, for everyone; the cookbook is at `/recipes` (`src/Root.tsx`). Two addresses on purpose: while they shared `/`, Back and reopening a tab couldn't reach the landing page. Old `/?cookbook=` links are sent on. The installed app starts at `/recipes` and skips the landing page. It must stay free of Firebase, so looking never makes a guest account.
- **New versions:** the service worker takes over as soon as it is downloaded (`autoUpdate`), and `src/services/update.ts` reloads the page when nothing can be lost: not while typing, nor on the editor, share, sign-in and cooking screens, which follow once left.
- **Backup:** when every Cloudflare model fails (error 4006: the account's free neurons are gone, which can outlast the 00:00 UTC reset), `answer()` asks `BACKUPS` (`gemini-3.5-flash-lite`, then `gemini-3.8-flash`) through `askGemini()`, for recipes, chat, tidying and pictures. Needs `GEMINI_API_KEY`; off for visitors from the EEA, the UK and Switzerland. Earlier turns go along as plain text. Hearing a video (`/listen`) has no backup; its pictures do.
- **Flame levels:** when most stove steps of a new recipe the AI wrote name no flame (`lacksFlame()`), its answer carries an "Add flame levels" button that asks the model for just that.
- **Substitutes:** `src/data/substitutes.ts` answers plain "what can I use instead of X?" questions on the device (offline, no allowance used); `substitutesFor()` leaves anything with a condition or an order to the AI. Add an ingredient there, with the amount and any allergen the swap brings in.
- **About the cook:** `about` (≤ 300 chars: diet, allergies, dislikes, from Settings) goes with the newest question. While it is set, the built-in substitutes list is skipped, because it can't check a swap against an allergy.
- **Device settings** (`src/services/prefs.ts`, `usePrefs()`): theme, text size, less movement, small sidebar, screen-on, timer sound and vibration, timer tone, large steps, start page, recipe order, library ideas on the Recipes page, usual servings and `aboutCook`, in localStorage under `sagebook.prefs`; never synced or exported. `index.html` applies the theme before first paint with the same rules.
- **Recipe time:** when prep and cook are both 0, `totalMinutes()` adds up the times named in the steps (`src/lib/duration.ts`, longer end of a range) and shows "About N min"; nothing is stored. Fewer than half the steps timed → no clock, and not "quick".

### The recipe library (`/discover`)
- **Source:** the [Wikibooks Cookbook](https://en.wikibooks.org/wiki/Cookbook:Table_of_Contents), text under CC BY-SA 4.0. `scripts/build-library.mjs` reads Wikimedia's own dump and writes `src/data/library/`: `index.json` (one short row per recipe: title, servings, minutes, level, courses, cuisines, food names, photo) and 32 `recipes-NN.json` (amounts, method, notes, photo credit; file = page id mod 32). No AI writes or changes anything in it. The site itself never contacts Wikibooks.
- **What gets in:** a page needs stated servings, at least 3 ingredients with amounts on most of them, at least 2 steps and markup the script can read completely. Left out: unfinished pages, whole old cookbooks, two-method pages, alcohol drinks, unsafe or unfit dishes, and the same dish twice. Of about 3,800 recipe pages, 1,132 pass; servings are never guessed. `src/data/library.test.ts` checks every recipe against the same Zod schema as a cook's own.
- **Worked out from the text:** course and cuisine from the page's categories and title, "no meat or fish" and "no egg" from the ingredient words, the time from the steps when none is stated ("About").
- **Photos** (about 320) are Wikimedia Commons thumbnails with a free licence, loaded from `upload.wikimedia.org` in its fixed widths (500, 960). Maker and licence are shown on the recipe page.
- **Same model:** `fullRecipe()` in `src/lib/library.ts` turns an entry into a normal `Recipe` (id `library-<page id>`, `source.url` = its Wikibooks page), so the scaler, Cooking Mode, `RecipeCard` and the Sage need nothing special. Saving makes a normal copy (`libraryCopy()`), without the photo, because recipes may only hold Cloudinary photos. The copy is recognised by its `source.url`, and the licence line shows wherever that source is kept, also in the World.
- **Loading:** `src/services/library.ts` fetches the index (77 kB compressed) when a page first needs it, and one file per opened recipe. The service worker keeps what was fetched, so it opens offline later; nothing is fetched up front. The eight starters are part of the library.
- **Search and filters** run on the device (`searchLibrary()`), with Indian and British names for foods (curd, brinjal, capsicum). They live in the address. The order changes once a day (`mixed()`).
- **Open questions** ("What should I cook for dinner?", "something spicy", also in Hinglish) are answered from the library without AI or a daily question (`src/lib/ideas.ts`). Every word must be one it knows; anything else ("healthy", "without onion") goes to the Sage. Diets in "About your cooking" that the library can check are applied; with anything it can't check, like an allergy, the library is left out and the Sage answers.
- **Suggestions** around the Sage (`src/lib/suggestions.ts`): the meal for the hour, foods asked about (kept on the device, `sagebook.foods`) or used in saved recipes, the weekend, and what an open recipe could need.
- **Asking from a library recipe** saves the cook's own copy first, then opens it beside the Sage; changes still wait for Keep. `askNext()` hands a question from any page to the Sage's. If an unfinished new recipe is there, a question that could change it is typed into the box but not sent.

To refresh the library, follow the steps at the top of `scripts/build-library.mjs` (Node 22.18 or newer), then run the tests.

## 6. Directory Layout

```text
cookbook-app/
├── public/
├── functions/api/import.ts   # String-sliced JSON-LD + YouTube metadata parser
├── src/
│   ├── components/           # layout/, recipe/ (block editor, embed, timer), scaling/
│   ├── engine/               # scaler.ts, scaler.test.ts, units.ts, canonical.ts, densities.ts, format.ts
│   ├── hooks/                # useRoute, useAuth, useCookbook(s), useOnline, useTimers, useWakeLock, useLocal, useRecipeEditor, useScalerView, useCookingSession, useAccount
│   ├── lib/                  # pure screen logic: home.ts (search/filters), editor.ts (block editor model), scaling.ts (scaled rows)
│   ├── data/starters.ts      # starter recipes (original, bundled, read-only), part of the library; starterCopy() makes the cook's own copy
│   ├── data/library/         # the recipe library, written by scripts/build-library.mjs: never edit by hand
│   ├── pages/                # CookbookHome, RecipeDetail, AddRecipe, CookMode, EventPlanner, Settings
│   ├── schemas/recipe.ts     # Zod form + backup validation (client-only)
│   ├── services/             # firebase.ts, images.ts, recipes.ts (writes), timers.ts, alerts.ts, device.ts (localStorage)
│   └── types/recipe.ts
└── firestore.rules
```
