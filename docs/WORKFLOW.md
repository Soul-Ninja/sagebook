# Development Workflow

## 1. Build Order
Follow the dependency order defined in `PROJECT.md`:
1. **Types & Pure Engine First:** `src/types/recipe.ts` → `src/engine/scaler.ts` + `scaler.test.ts` → `units.ts` → `canonical.ts` → `format.ts` (and `densities.ts` for Phase 2).
2. **Services & Hooks:** `firebase.ts`, `images.ts`, `useTimers.ts`, `useWakeLock.ts`, `useCookbook.ts`.
3. **UI Pages & Components:** Block editor, Cooking Mode, Cookbook Home, Settings (Account Claim + JSON Export).
4. **Serverless Importer (Phase 1B):** `functions/api/import.ts` + manual-entry fallback.

Stay within the active phase (`1A` → `1B` → `2` → `3`) so core workflows are tested on real phones before adding complexity.

---

## 2. Branching & Preview Deploys
- **`main`:** Always deployable; maps to production on Cloudflare Pages.
- **Feature branches:** `feat/<short-name>`, `fix/<short-name>`, `docs/<short-name>`.
- Cloudflare Pages builds a preview URL for every branch/PR — use preview URLs to test PWA install, wake lock, and timers on physical Android/iOS devices before merging.

---

## 3. Verification Before Merging
Before marking any task or PR done:
1. **Unit tests pass:** `npm test` — specifically verify `scaler.test.ts` covers:
   - Round-trip scaling ($N \rightarrow M \rightarrow N$ restores base quantities)
   - Monotonicity (increasing servings never decreases any ingredient)
   - Down-scaling contract ($f < 1$ matches documented behavior)
   - Fixed-item invariance across all $f$
   - Dampened max-hold ($f = 100$ never exceeds $q_{\max}$)
2. **Typecheck & build pass:** `npx tsc --noEmit` and `npm run build` succeed with zero errors.
3. **Docs stay in sync:**
   - Schema, rules, or scaling changes → update `docs/ARCHITECTURE.md`
   - New env vars or setup steps → update `.env.example` and `docs/DEVELOPMENT.md`
   - Completed milestones → check off items in `PROJECT.md`

---

## 4. Working with AI Assistants (Claude / Antigravity)
- Keep `CLAUDE.md` as the concise rulebook; do not duplicate long specs into it.
- Ask the assistant to implement and test **one cohesive slice at a time** (e.g., `scaler.ts` + tests, then `units.ts` + tests).
- Require explicit confirmation before adding new npm dependencies or modifying Firestore security rules.

---

## 5. Step-by-Step Skill Playbook (`.claude/skills/`)

Use this table to know **which skill to invoke (or expect Claude to load) at each step**:

| Step / Situation | Skills to Use | What They Do Here |
| :--- | :--- | :--- |
| **Every feature / refactor** | `ponytail` | Keeps code minimal (YAGNI) — stops over-engineering and extra dependencies. |
| **Any bug, test failure, or error** | `systematic-debugging` | Root-cause investigation before changing code. |
| **Step 1: Types & Pure Engine** (`src/types/`, `src/engine/`) | `vitest`, `zod` | `vitest` for `scaler.test.ts`, `units`, `canonical`, `densities`; `zod` for client-side schema/backup validation *(not in 10 ms Worker)*. |
| **Step 2: Auth, Firestore & Rules** (`services/firebase.ts`, `firestore.rules`) | `firebase-auth-basics`, `firestore-rules-creation` | Anonymous durability, `signInWithPopup`, account merge, `{token}` path rules, constrained `list` queries. |
| **Step 3A: Plan a new UI screen** (before writing JSX) | `product-design` | Maps interactions, edge cases, empty/error states, and safeguards first. |
| **Step 3B: Build UI components** (`src/pages/`, `src/components/`) | `shadcn`, `impeccable` | `shadcn` for accessible primitives & semantic tokens; `impeccable` for mobile-first polish without generic AI-slop. |
| **Step 4: Verify finished UI** (after building a screen) | `ui-verification` | Audits mobile viewport, touch targets, overflow, focus order, and accessibility. |
| **Step 5: Phase 1B Importer** (`functions/api/import.ts`) | `workers-best-practices` | Keeps JSON-LD extraction under the 10 ms CPU ceiling with proper timeouts/streaming. |
| **Later (only if codebase gets large)** | `graphify` | Generates a knowledge graph of the repo; skip during Phase 1–2. |
