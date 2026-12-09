# PROJECT.md — Sagebook (Personal & Social Cookbook)

## Current Status
- **Active Milestone:** Phase 1A — Core Cookbook, Smart Scaling & Hands-Free Cooking (MVP)
- **Stage:** Vite 7 + React + TypeScript + Tailwind + Vitest scaffold and `src/types/recipe.ts`, `src/engine/scaler.ts` and Zod schemas (`src/schemas/recipe.ts`, incl. backup file format), `src/services/firebase.ts` (anonymous auth, popup sign-in/link, offline cache, claim nudge, JSON export) and `src/services/images.ts` done (`vite-plugin-pwa`, `firestore.rules` still pending); next: `units.ts`, `canonical.ts`, `format.ts`.

---

## 1. Vision, Name & UI Direction
**Sagebook** is a mobile-first Progressive Web App (PWA) for personal and friends-and-family cooking. It solves three everyday kitchen problems:
1. **Scaling without ruining seasoning:** Traditional apps multiply everything linearly, producing `1.5 cloves garlic`, double baking powder, or under/over-seasoned batches.
2. **Cooking without fighting your phone:** Hands-free Cooking Mode keeps the screen awake, tracks timestamp-based timers across app switches, and fires notifications when timers end.
3. **Zero-friction ownership:** Runs at **₹0** with **no payment card required** (Firebase Spark + Cloudflare Pages/Functions + Cloudinary Free), installed straight from the browser.

### UI & Aesthetic Inspiration *(Reference photos/videos to be provided before UI build)*
- ***Just Add Magic*** — Warm, tactile magical cookbook feel: personal recipe pages, handwritten-style notes/taste tips, and a cozy, treasure-book atmosphere.
- ***That Time I Got Reincarnated as a Slime* (Great Sage / Raphael)** — Crisp, analytical knowledge organization: structured ingredient/tag breakdowns, clean scaling readouts, and an uncluttered HUD-like Cooking Mode for timers and active steps.

## 2. Scope Boundaries (Non-Goals)
- **No paid cloud infrastructure:** Do not introduce Firebase Storage, Firebase Cloud Functions (Blaze), Cloudflare R2, or Workers Paid.
- **No AI recipe parsing in v1:** Importer uses deterministic `schema.org/Recipe` JSON-LD + string/unit parsing with a manual-entry fallback.
- **No self-hosted video uploads:** Video clips embed YouTube via iframe with start/end timestamps.
- **No standalone Menu Boards phase:** Lightweight cafe/restaurant inspiration items are folded directly into the Phase 2 Event Planner.

## 3. Stack & Free-Tier Summary

| Service | Tier | Key Limits |
| :--- | :--- | :--- |
| Firebase Auth + Identity Platform | Spark (Free) | 50K MAU; Google + Email/Password + Anonymous (auto-clean-up **OFF**) |
| Cloud Firestore | Spark (Free) | 1 GiB stored · 50K reads / 20K writes / 20K deletes per day · 10 GiB/mo egress |
| Cloudflare Pages | Free | Unlimited bandwidth · 500 builds/mo · 20K files/deploy · SPA fallback (no `404.html`) |
| Cloudflare Pages Functions | Workers Free | 100K requests/day (account-wide) · **10 ms CPU/invocation ceiling** |
| Cloudinary | Free (No card) | 25 credits/mo (fixed upload preset + in-browser compression) |

---

## 4. Phased Roadmap

### Phase 1A — Core Cookbook, Smart Scaling & Hands-Free Cooking (MVP)
- [ ] Initialize Vite + React + TypeScript + Tailwind + `vite-plugin-pwa` *(Skills: `ponytail`, `shadcn`)*
- [x] Implement `src/types/recipe.ts` (recipes, blocks, ingredients, cookbooks, events) *(Skills: `zod`, `ponytail`)*
- [x] Implement & test `src/engine/scaler.ts` + `scaler.test.ts` (5 modes + taste multipliers) *(Skills: `vitest`, `ponytail`)*
- [ ] Implement `src/engine/units.ts`, `src/engine/canonical.ts`, `src/engine/format.ts` *(Skills: `vitest`, `zod`)*
- [ ] Set up Firebase Auth (anonymous with auto-clean-up OFF) + Firestore offline cache + `firestore.rules` *(Skills: `firebase-auth-basics`, `firestore-rules-creation`)*
- [ ] Add Settings **"Claim your account"** prompt (with ~20-day dormancy nudge) & **JSON export** ("Download my data") *(Skills: `firebase-auth-basics`, `zod`, `product-design`)*
- [ ] Build mobile-first navigation (`Cookbook`, `Add Recipe`, `Cooking Mode`, `Settings`) & responsive desktop layout *(Skills: `product-design`, `shadcn`, `impeccable`, `ui-verification`)*
- [ ] Build modular Block Editor (`ingredient_group`, `step`, `video_clip`, `note`/`taste_tip`) with one-tap `scaleMode` override *(Skills: `product-design`, `shadcn`, `impeccable`, `ui-verification`)*
- [ ] Build Cooking Mode (large text, tap-to-check, wake lock + iOS fallback, timestamp timers + Web Notifications API) *(Skills: `product-design`, `impeccable`, `ui-verification`)*
- [ ] Deploy MVP to Cloudflare Pages (`pages.dev`) and test on mobile *(Skills: `ui-verification`)*

### Phase 1B — URL & YouTube Importer
- [ ] Build `functions/api/import.ts` within the 10 ms CPU ceiling (string-sliced JSON-LD, 8 s timeout, 2 MB cap, no HTML parser) *(Skills: `workers-best-practices`, `vitest`)*
- [ ] Connect importer UI with YouTube timestamp support and manual-entry fallback *(Skills: `product-design`, `impeccable`, `ui-verification`)*
- [ ] Pipe imported `recipeIngredient` strings through `units.ts` and `canonical.ts` *(Skills: `vitest`, `zod`)*

### Phase 2 — Party & Wedding Event Planner
- [ ] Build Event Builder (`party` / `wedding` / `gathering`, target `guestCount`) *(Skills: `product-design`, `shadcn`, `impeccable`)*
- [ ] Multi-course menu picker with `servingsPerGuest` and lightweight restaurant/cafe inspiration items *(Skills: `product-design`, `impeccable`, `ui-verification`)*
- [ ] Implement `src/engine/densities.ts` and consolidated Master Shopping List (no-guess fallback when density is unknown) *(Skills: `vitest`, `ponytail`)*
- [ ] Auto-generated Day-Before / Day-Of Prep Schedule from `makeAheadHours` and `holdsWell` *(Skills: `vitest`, `impeccable`)*
- [ ] Support recipe soft-delete (`deleted: true` tombstones) so event references stay intact *(Skills: `firestore-rules-creation`)*

### Phase 3 — Accounts & Cookbook Sharing
- [ ] Account linking (`linkWithPopup` / `linkWithCredential`) for Google and Email/Password *(Skills: `firebase-auth-basics`)*
- [ ] Account-merge utility for `auth/credential-already-in-use` (copy → verify → delete in ≤500-op batches) *(Skills: `firebase-auth-basics`, `vitest`)*
- [ ] Cloud sync status indicators *(Skills: `product-design`, `impeccable`)*
- [ ] Link-based cookbook sharing via `cookbooks/{cookbookId}/public/{token}` (≥128-bit tokens, key-deletion revocation, recipe forking with `forkedFrom`) *(Skills: `firestore-rules-creation`, `ui-verification`)*
- [ ] *(Optional future add-on)* Email invites (`invites` collection) if a free-tier mail provider (Resend/Postmark) is added
