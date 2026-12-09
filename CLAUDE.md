# CLAUDE.md — Sagebook PWA Instructions

## 1. Project Snapshot & Cost Rule
- **App:** **Sagebook** (Personal & Social Cookbook) — a mobile-first PWA (`React + Vite + TypeScript + Tailwind CSS + Firebase Spark + Cloudflare Pages/Functions + Cloudinary Free`).
- **Hard Cost Constraint:** **₹0 / no-card stack.** Never introduce Firebase Storage, Firebase Cloud Functions (Blaze), Cloudflare R2, Workers Paid, or paid third-party APIs without explicit approval.

## 2. Documentation Map
Keep this file concise; consult the project docs for full specifications:
- `PROJECT.md` — Product vision, phased roadmap, and current phase status.
- `docs/ARCHITECTURE.md` — Firestore data model, security rules, 5-mode scaling math, media, and 10 ms importer design.
- `docs/DEVELOPMENT.md` — Local setup, environment variables, commands, testing, and Cloudflare/Firebase deploy checklist.
- `docs/WORKFLOW.md` — Branching, commit/PR conventions, doc-sync rules, and phase tracking.

## 3. Non-Negotiable Architecture Invariants
- **Single-source ingredients:** Ingredients live **only** inside `ingredient_group` blocks. Never add a duplicate top-level `ingredients` array on `recipes`.
- **Soft deletes:** Recipes use `deleted: true` tombstones so `events` and shared cookbooks never have dangling references.
- **5-Mode Scaling Engine (`src/engine/`):**
  - Support `linear`, `dampened` (saturating asymptote $q(f) = q_{\text{base}} + (q_{\max} - q_{\text{base}})(1 - f^{-k})$ for $f \ge 1$, plus an explicit tested rule for $f < 1$), `discrete`, `leavening` ($f^{0.8}$), and `fixed`.
  - Never alter scaling formulas or rounding without updating and running `src/engine/scaler.test.ts`.
- **10 ms CPU Ceiling (`functions/api/import.ts`):**
  - **Never** install or use HTML parsers (`cheerio`, `jsdom`, `node-html-parser`).
  - Extract `schema.org/Recipe` JSON-LD using string slicing + `JSON.parse`, with an ~8 s fetch timeout, ~2 MB response cap, and a manual-entry UI fallback.
- **Firestore Security Rules & Sharing:**
  - Never query `shareToken` in a `where` clause (Firestore rules cannot inspect `where`-clause values).
  - Authorize shared access via the `{token}` path wildcard (`cookbooks/{cookbookId}/public/{token}`) with ≥128-bit random tokens and map-based revocation on `cookbooks`.
  - Rules must check IDs (`ownerId`, `collaboratorIds`, `{token}`), **never** email arrays.
  - Every `list` query must be constrained so rules can prove authorization for all potential matches.
- **Auth & Hosting:**
  - Always use `signInWithPopup` (never `signInWithRedirect`).
  - Handle `auth/credential-already-in-use` during account linking with a copy → verify → delete merge utility (≤500-op batches).
  - **Never** add a top-level `public/404.html` (it disables Cloudflare Pages SPA fallback routing).
- **Shopping List Unit Conversion:** Only convert between weight and volume when `canonicalId` exists in `src/engine/densities.ts`; otherwise display both entries (e.g., `"200 g + 1 cup flour"`) rather than guessing.

## 4. Build Order & Scope Discipline
- **Engine-first:** Build and test `src/types/recipe.ts`, `src/engine/scaler.ts` (+ `scaler.test.ts`), `src/engine/units.ts`, and `src/engine/canonical.ts` before building UI.
- **Phase discipline:** Work strictly within the active phase (`Phase 1A` → `1B` → `2` → `3`). Do not build future-phase collections or UI early unless asked.

## 5. Commands & Verification
*(Update exact script names once `package.json` is initialized.)*
- Run unit tests and TypeScript typecheck (`tsc --noEmit`) after any change to `src/engine/` or `src/types/`.
- Run a production build (`npm run build`) before considering any feature complete.

## 6. Coding Style & Guardrails
- **TypeScript:** Strict mode; avoid `any`. Define explicit interfaces for all Firestore documents and blocks.
- **UI:** Mobile-first responsive (bottom nav on mobile, sidebar/grid on desktop), offline-friendly, and expose a one-tap `scaleMode` override in the block editor. Aesthetic direction blends *Just Add Magic* (warm, tactile cookbook) with *That Time I Got Reincarnated as a Slime* (Great Sage/Raphael structured knowledge & crisp HUD-style Cooking Mode); wait for user-provided reference photos/videos before finalizing visual styling.
- **Dependencies:** Ask before adding new npm packages, especially anything that increases bundle size or Pages Functions CPU time.
- **Secrets:** Never hardcode Firebase or Cloudinary credentials or commit `.env`. Update `.env.example` whenever a new environment variable is added.
- **Docs Sync:** Keep `PROJECT.md` and `docs/*.md` updated whenever schemas, env vars, or architecture decisions change.

## 7. Skill Routing (`.claude/skills/`)
Load and follow the matching skill from `.claude/skills/` based on the task:
- **Always / Code Simplicity:** `ponytail` — Enforce YAGNI; avoid unnecessary wrappers, abstractions, or dependencies.
- **Debugging Any Failure:** `systematic-debugging` — Use before guessing fixes whenever tests, builds, or runtime flows fail.
- **Step 1 — Types & Pure Engine (`src/types/`, `src/engine/`):** `vitest` (all engine unit tests) + `zod` (client-side validation/backups only; never inside the 10 ms Worker).
- **Step 2 — Auth, Firestore & Rules (`services/firebase.ts`, `firestore.rules`):** `firebase-auth-basics` + `firestore-rules-creation`.
- **Step 3 — UI Design & Build (`src/pages/`, `src/components/`):** `product-design` (map flows/edge cases *before* coding) → `shadcn` (component composition if `components.json` is present) + `impeccable` (visual polish, anti-slop layout).
- **Step 4 — UI Verification:** `ui-verification` (audit layout, touch targets, overflow, and accessibility after building UI).
- **Step 5 — Phase 1B Importer (`functions/api/import.ts`):** `workers-best-practices` (enforce 10 ms CPU ceiling, timeouts, and streaming).
- **Later (Large Codebase Only):** `graphify` — Skip until the codebase grows large enough to need a dependency graph.
