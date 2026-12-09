# Personal & Social Cookbook Web App — Project & Architecture Plan

A mobile-first Progressive Web App (PWA) built with **React (Vite) + Tailwind CSS + Firebase (Auth + Firestore) + Cloudflare Pages**, designed for both mobile and desktop. It combines modular block-based recipes, YouTube/URL imports, smart serving and taste scaling, shareable cookbooks, and party/wedding event planning.

**Cost goal:** ₹0 to build and run at personal / friends-and-family scale, with **no payment card required** (Firebase Spark plan + Cloudflare free plan + Cloudinary free plan). Installed from the browser as a PWA, so no app store fees.

---

## 1. Tech Stack

| Layer | Choice | Why It Fits | Cost |
| :--- | :--- | :--- | :--- |
| **Frontend** | React + Vite + TypeScript | Fast dev server, clean component model, easy PWA support (`vite-plugin-pwa`) for "Add to Home Screen" on mobile. | Free (open source) |
| **Styling** | Tailwind CSS | Rapid mobile-first responsive design (bottom nav on mobile, sidebar/grid on PC). | Free (open source) |
| **Auth** | Firebase Auth + Identity Platform (Spark plan) | 50K MAU included; anonymous auth from day one with **auto-clean-up disabled**, plus Google or Email/Password linking and a "Claim your account" prompt in Settings. | Free |
| **Database** | Cloud Firestore (Spark plan) | Real-time sync across mobile & PC, offline persistence for cooking without Wi-Fi. | Free within quota (1 GiB stored, 50K reads / 20K writes / 20K deletes per day, 10 GiB/mo egress) |
| **Hosting** | Cloudflare Pages (`yourapp.pages.dev`) | Unlimited bandwidth and static requests, 500 builds/month, 20K files/deploy, preview URL per branch/PR, global CDN. | Free |
| **Serverless** | Cloudflare Pages Functions (Workers Free) | Fetch webpage/YouTube metadata and parse `schema.org/Recipe` JSON-LD on import (avoids browser CORS limits). Replaces Firebase Cloud Functions, which need Blaze. **10 ms CPU/invocation ceiling** — no HTML parser; string-slice JSON-LD only. | Free tier (100K req/day shared across account) |
| **Media** | YouTube embeds + Cloudinary Free | YouTube links embed via iframe with timestamps; thumbnails built from the video ID (`img.youtube.com/vi/<id>/hqdefault.jpg`). Dish photos compressed in-browser (~100–200 KB) and uploaded to **Cloudinary Free** with a fixed upload preset (no credit card required; avoids on-the-fly transformation credit burn). Optional zero-dependency fallback: compressed JPEG (~150 KB) stored in Firestore. **Not Firebase Storage** (requires Blaze) and **not Cloudflare R2** (requires a payment method). | Free (25 credits/mo) |
| **Custom domain** | Optional, later | Connect to the same Pages project with no code changes. | ~₹500–1,500/year (optional) |

### Hosting setup checklist
1. Enable **Identity Platform** on the Spark project and set **anonymous account auto-clean-up to OFF** in Firebase Console → Authentication → Settings → Sign-in methods.
2. Add `yourapp.pages.dev` (and any preview domains used for testing login) to **Firebase Console → Authentication → Settings → Authorized domains**.
3. Use **`signInWithPopup`**, not `signInWithRedirect` — redirect sign-in breaks on non-Firebase domains because browsers (especially Safari) block the cross-site storage it relies on.
4. Do **not** add a top-level `404.html`: Pages then serves `index.html` for unknown paths, so deep links like `/recipe/123` work on refresh.

---

## 2. Core Data Model (Firestore)

### Collections Overview
- **`users`**: `uid`, `displayName`, `email`, `photoURL`, `isAnonymous`, `createdAt`
- **`cookbooks`**: `id`, `ownerId`, `title`, `description`, `visibility` (`private` | `shared` | `public`), `collaboratorIds` (array of user IDs), `shareTokens` (map of `token -> { role: 'viewer' | 'collaborator', createdAt }`, ≥128-bit random tokens for revocation)
- **`cookbooks/{cookbookId}/public/{token}`**: Token-addressed share grant document so Firestore security rules can authorize `get()` directly via the `{token}` path wildcard (or a dedicated `shares/{token}` collection with denormalized cookbook/recipe pointers).
- **`recipes`**: `id`, `cookbookId`, `authorId`, `title`, `baseServings`, `prepMinutes`, `cookMinutes`, `makeAheadHours`, `holdsWell`, `source` (`type`: `youtube` | `url` | `original`, `url`, `startTime`), `forkedFrom` (`recipeId`, `authorId`, optional), `blocks` (ordered array of content blocks), `canonicalIds` (array of `canonicalId` strings for ingredient search), `scalingProfile`, `deleted` (boolean tombstone flag — preserves references in events and shared cookbooks)
- **`events`**: `id`, `ownerId`, `name`, `type` (`party` | `wedding` | `gathering`), `guestCount`, `menuItems` (each: `recipeId` or lightweight inspiration item `{ title, venue?, notes? }`, `course`, `servingsPerGuest`), `prepSchedule`
- **`invites`** *(optional, future add-on)*: `id`, `cookbookId`, `email`, `role`, `invitedBy`, `status` (`pending` | `accepted`) — only needed if an external email provider (e.g. Resend / Postmark free tier) is added later.

### Ingredient Shape
Ingredients live **only** inside `ingredient_group` blocks (single source of truth — no separate top-level `ingredients` field):

```ts
interface Ingredient {
  id: string;            // stable ID, referenced by step blocks
  qty: number | null;    // null = "to taste"
  unit: string | null;   // canonical unit (g, ml, tsp, cup, piece...)
  name: string;          // display name as written
  canonicalId?: string;  // e.g. "garlic" — lets the shopping list merge entries
  scaleMode: 'linear' | 'dampened' | 'discrete' | 'leavening' | 'fixed';
  scaleMax?: number;                   // q_max asymptote for 'dampened' at f >= 1
  scaleConvergence?: number;           // k convergence rate for 'dampened' at f >= 1
  scaleExponent?: number;              // explicit exponent when scaling down (f < 1)
  tasteTags?: ('heat' | 'richness' | 'aromatic')[];
}
```

### Modular Recipe Blocks
Each recipe is composed of ordered **blocks** so instructions, timers, and video clips sit naturally together:
- **`ingredient_group`**: Named group (e.g., *Marinade*, *Sauce*) containing `Ingredient` items.
- **`step`**: Instruction text + optional `ingredientIds` (references, not copies) + optional **inline timer** (e.g., `12 min`).
- **`video_clip`**: Embedded YouTube player with optional start/end timestamp (e.g., jump straight to `02:15`).
- **`note` / `taste_tip`**: Personal tweaks (e.g., *"Add extra butter if doubling"*).

### Known Limits & Security Rules Constraints
- Firestore has no full-text search; filter recipes client-side (fine at personal scale) and index `canonicalIds` for ingredient-level filtering.
- Keep reads low: load a cookbook's recipe list once and use real-time listeners instead of re-reading whole cookbooks on every screen.
- Security rules check `ownerId`, `collaboratorIds`, and `{token}` path wildcards — **never** email arrays and never `where('shareToken', '==', ...)` queries (Firestore rules cannot inspect `where`-clause values).
- Every `list` query must be constrained (e.g. `where('collaboratorIds', 'array-contains', uid)`) so Firestore rules can prove authorization for all potential matching documents. Document this constraint in `firestore.rules`.

---

## 3. Smart Scaling Engine (Servings + Taste)

Linear scaling (`qty * targetServings / baseServings`) preserves concentration by construction — it does **not** make a dish saltier as you scale up. What actually breaks under naive linear scaling is:
1. **Discrete items** (`1.5 cloves garlic`, `0.5 bay leaf`).
2. **Small-batch resolution** (`½ tsp` → `¼ tsp`, below measuring accuracy).
3. **Leavening** (doubling baking powder causes overflow/metallic taste).
4. **Pan-greasing / frying depth / whole aromatics** (scale with surface area or stay fixed).
5. **Aromatic/salt/chili saturation at high volume** (perceived intensity follows a roughly logarithmic Weber–Fechner curve and plateaus).

This app uses **five explicit scaling modes** + **taste sliders**:

1. **Ingredient Scaling Rules (`scaleMode`)**:
   - **`linear` (1:1)**: Main proteins, veggies, grains, liquids (e.g., chicken, rice, water).
   - **`discrete`**: Whole countable items (cloves, eggs, onions, bay leaves) — rounds `qty * f` to practical whole/half counts.
   - **`leavening`**: Baking powder/soda, yeast — explicitly sub-linear (`qty * f^0.8`).
   - **`fixed`**: Pan-greasing oil, whole cinnamon sticks, or fixed-volume frying oil (`qty` unchanged at every `f`).
   - **`dampened`**: Salt, strong spices, chili, garlic, butter.
     - **Scaling up (`f >= 1`)**: Saturating asymptote curve:
       `q(f) = q_base + (q_max - q_base) * (1 - f^(-k))`
       where `q(1) = q_base` and `q -> q_max` as `f -> infinity`. This converges naturally instead of drifting away from linear at event scale.
     - **Scaling down (`f < 1`)**: Explicit, documented rule (`q_base * f^e` with per-ingredient `scaleExponent`, or linear), tested so down-scaling behavior never changes silently.
     - Dampened items are shown as a **range** (e.g., *"18–25 g, adjust to taste"*), and event-scale batches also show taste-check notes since large quantities are usually cooked in several batches.
2. **Taste & Style Adjustments**:
   - Interactive sliders/presets in Cooking Mode: **Spice/Heat** (`Mild` / `Balanced` / `Spicy`), **Richness** (`Light` / `Classic` / `Rich`), and **Garlic/Herb** boost.
   - Applies a multiplier (e.g., `0.7x`, `1.0x`, `1.4x`) only to ingredients with matching `tasteTags`.
3. **Timing & Portion Hints**:
   - Prep time scales gently with volume. **Active cook time stays fixed**; the app shows a batch hint instead (e.g., *"Cook in 2 batches for 6+ servings"*).
   - Unit-aware rounding, practical minimums per unit, and fraction formatting with tolerance match (`0.5` → `½`, `0.33` → `⅓`) for cup/spoon units only; metric units round to sensible values (e.g., nearest `5 g`).

---

## 4. Phased Roadmap

### Phase 1A — Core Cookbook, Smart Scaling & Hands-Free Cooking (MVP)
- **Durable Auth & Backup from Day 1**: Anonymous auth with **auto-clean-up disabled** (Identity Platform on Spark) + Firestore offline cache. Include a **"Claim your account"** prompt in Settings (with a dormancy nudge if anonymous > ~20 days) and a **JSON export ("Download my data")** button from day one.
- **Mobile-first UI**: Bottom navigation bar (`Cookbook`, `Add Recipe`, `Cooking Mode`, `Settings`) + responsive desktop layout.
- **Recipe Builder**: Create recipes using modular blocks (Ingredients, Steps, Timers, Notes), with a one-tap `scaleMode` override per ingredient.
- **Smart Serving & Taste Scaler**: Live serving stepper (`1, 2, 3, 4...`) + Taste toggles that recalculate quantities in real time and show batch hints for cook times.
- **Hands-Free Cooking Mode**: Large text, tap-to-check ingredients, timestamp-based countdown timers, screen wake-lock (with iOS home-screen PWA fallback), and **Web Notifications API** alerts when a timer's end timestamp passes (requested when starting a timer, with an in-app banner fallback on older iOS).
- **Deploy**: Cloudflare Pages on `yourapp.pages.dev` (see hosting checklist in §1).

### Phase 1B — URL & YouTube Importer
- **YouTube & Source Saver**: Paste a YouTube link (with optional timestamp) or article URL.
- **10 ms-Budget Pages Function (`functions/api/import.ts`)**: Fetch with an ~8 s timeout and ~2 MB response cap (stream/bail early). Locate `<script type="application/ld+json"` via string slicing (no HTML parser), `JSON.parse` candidates, and extract `schema.org/Recipe` data (< 2 ms typical). Always provide a **manual-entry fallback** if import fails or times out.
- **Structured Ingredient Classification**: Pipe imported `recipeIngredient` strings through `engine/units.ts` (quantity/fraction/unit parser) and `engine/canonical.ts` (~40-entry dictionary assigning `canonicalId`, default `scaleMode`, and `tasteTags`) so imported recipes retain full smart-scaling support.

### Phase 2 — Party & Wedding Event Planner
*(Promoted ahead of sharing polish; folds in lightweight cafe/restaurant inspiration items instead of a separate Menu Boards phase.)*
- **Event Builder**: Create an event (*Wedding*, *Birthday Party*, *Dinner Party*) with a target guest count (e.g., 20, 100, 250).
- **Multi-Course Menu**: Pick starters, mains, desserts, and drinks from your cookbook (or add lightweight restaurant/cafe inspiration items directly to `menuItems`). Each item has a **`servingsPerGuest`** share — 100 guests ≠ 100 servings of each of three mains.
- **Batch Scaling & Prep Timeline**:
  - Consolidated **Master Shopping List**, merging items by `canonicalId` using `engine/densities.ts` (grams-per-cup table for common ingredients). When an ingredient's density is unknown, **do not convert** — display both entries (e.g. `"200 g + 1 cup flour"`).
  - Auto-generated **Day-Before / Day-Of Prep Schedule** from each recipe's `makeAheadHours` and `holdsWell`.
  - Soft-deleted recipes (`deleted: true` tombstones) keep event menus intact.

### Phase 3 — Accounts & Cookbook Sharing
- **Account Linking & Merge**: Upgrade anonymous users to Google or Email/Password (`linkWithPopup` / `linkWithCredential`). Handle `auth/credential-already-in-use` with a mechanical **account-merge utility** (batch-copy cookbooks/recipes from the anonymous UID to the existing UID in ≤500-op batches, verify, then delete source).
- **Cloud Sync**: Already in place from Phase 1A; add sync-status indicators.
- **Link-Based Cookbook Sharing**: Generate a ≥128-bit `shareToken` link (`cookbooks/{cookbookId}/public/{token}`, view-only or collaborator) with key-deletion revocation, so friends/family can browse or **fork** recipes into their own cookbook (`forkedFrom` keeps attribution). Email invites (`invites` collection) remain an optional future add-on requiring a mail provider.

---

## 5. Proposed Project Structure

```text
cookbook-app/
├── public/
├── functions/             # Cloudflare Pages Functions (Workers Free, 10 ms CPU limit)
│   └── api/
│       └── import.ts      # String-sliced JSON-LD + YouTube metadata parser (no HTML parser)
├── src/
│   ├── components/
│   │   ├── layout/        # Mobile bottom nav, desktop sidebar
│   │   ├── recipe/        # Block editor (with scaleMode control), YouTube embed, timer widget
│   │   └── scaling/       # Serving stepper & taste profile controls
│   ├── engine/
│   │   ├── scaler.ts      # 5-mode serving + taste scaling (asymptote dampened, discrete, leavening)
│   │   ├── scaler.test.ts # Unit tests (round-trip, monotonicity, down-scale contract, fixed, max-hold)
│   │   ├── units.ts       # String -> structured ingredient parser + unit conversion
│   │   ├── canonical.ts   # Curated canonicalId + default scaleMode + tasteTags dictionary
│   │   ├── densities.ts   # Grams-per-cup table by canonicalId (for Phase 2 shopping list)
│   │   └── format.ts      # Fraction / metric rounding & practical minimums
│   ├── hooks/             # useTimers (timestamp + Web Notifications), useWakeLock, useCookbook
│   ├── pages/             # CookbookHome, RecipeDetail, AddRecipe, CookMode, EventPlanner, Settings
│   ├── services/
│   │   ├── firebase.ts    # Firebase app, auth (anon + linking + merge), firestore setup, JSON export
│   │   └── images.ts      # In-browser photo compression + Cloudinary fixed-preset upload
│   ├── types/
│   │   └── recipe.ts      # TypeScript interfaces for blocks, recipes, cookbooks, events
│   └── App.tsx
├── firestore.rules        # Security rules (owner / collaborator / {token} path wildcard)
├── package.json
└── tailwind.config.js
```

**Build first:** `types/recipe.ts`, `engine/scaler.ts` (with `scaler.test.ts`), `engine/units.ts`, and `engine/canonical.ts` — everything else depends on the data shape, parsing, and scaling logic. (`engine/densities.ts` can follow with Phase 2.)

---

## 6. Cost Summary

| Stage | Expected Cost |
| :--- | :--- |
| Building all phases + personal / friends-and-family use | **₹0**, no card needed (Firebase Spark + Cloudflare Pages/Functions + Cloudinary Free) |
| Custom domain (optional) | ~₹500–1,500/year |
| Optional email invites (if added later) | Free tier via Resend / Postmark (low thousands of emails/mo) |
| Growth to thousands of daily users | May exceed Firestore free quota — watch the Firebase usage dashboard; if upgrading to Blaze, set a budget alert immediately (alerts notify, they don't cap spending) |
| Future extras not in this plan (AI parsing, Workers Paid, video uploads, push at scale) | Would add costs |

Free tiers can change over time; re-check Firebase, Cloudflare, and Cloudinary pricing pages before major launches.
