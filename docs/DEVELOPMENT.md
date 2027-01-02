# Development Guide

## 1. Prerequisites
- **Node.js** (LTS 20+ recommended) and `npm`
- A free **Firebase** project (Spark plan)
- A free **Cloudflare** account (Pages + Pages Functions)
- A free **Cloudinary** account (no payment card required)

---

## 2. Local Setup

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local` with your Firebase web app config and Cloudinary preset (never commit `.env.local`).

---

## 3. One-Time Cloud Console Checklist

### Firebase Console
1. **Enable Identity Platform** on your Spark project (free up to 50K MAU).
2. Go to **Authentication → Settings → Sign-in methods** and set **Automatic clean-up for anonymous accounts to OFF**.
3. Enable **Anonymous**, **Google**, and **Email/Password** sign-in providers.
4. Go to **Authentication → Settings → Authorized domains** and add:
   - `localhost` (for local dev)
   - `yourapp.pages.dev` (production)
   - Any preview subdomain pattern used when testing auth on branch deploys.
5. Enable **Cloud Firestore** in production mode and deploy `firestore.rules`. Before the World opens (Phase 5D), also deploy the feed's indexes: `npx firebase deploy --only firestore --project <id>` sends both rules and `firestore.indexes.json`.
6. Optional: **Google Analytics** (Project settings → Integrations). Put the web app's `measurementId` (`G-…`) in `VITE_FIREBASE_MEASUREMENT_ID`; analytics loads only in production builds and stays off when the variable is empty. It sets cookies, so visitors from regions that require consent (EU/UK) need a consent banner before it is relied on.

### Cloudflare Pages
1. Connect the Git repository to Cloudflare Pages.
2. Build command: `npm run build` · Output directory: `dist`.
   Add every `VITE_FIREBASE_*` value from `.env.example` as a Pages environment variable before the first deploy: they are baked in at build time, so changing one needs a redeploy.
3. Set the Functions **compatibility date** in the Pages project settings to the deploy date (there is no Wrangler config file); review Cloudflare's compatibility-date changes before moving it forward.
4. **The Sage (Phase 4A, optional):** under the project's **Settings → Bindings** add (a) **Workers AI** with variable name `AI`, and (b) a **KV namespace** with variable name `SAGE_KV` (create one first under **Storage & Databases → KV**, e.g. `sagebook-sage`). Both are free-tier and need no card or API key. Redeploy after adding them. Without them `/api/sage/tidy` answers `not_configured` and the editor says the Sage isn't switched on.
5. **YouTube descriptions (optional, free, no card):** in [Google Cloud Console](https://console.cloud.google.com/) pick a project (the Firebase one works), enable **YouTube Data API v3** under *APIs & Services → Library*, then *Credentials → Create credentials → API key*. Under *API restrictions* limit the key to YouTube Data API v3; leave *Application restrictions* on None, because Cloudflare's servers have no fixed address. In Cloudflare Pages add it as `YOUTUBE_API_KEY`, type **Secret**, and redeploy. Without it a YouTube link still adds the video and its title.
   - **Gemini: watching videos, and the Sage's backup (optional, free, no card):** without it the Sage stops when Cloudflare's 10,000 free neurons a day are gone. Create a key in [Google AI Studio](https://aistudio.google.com/apikey) in a project **without billing**, so it can never cost anything; keep it out of the Firebase project. Add it in Cloudflare Pages as `GEMINI_API_KEY`, type **Secret**, and redeploy.
6. **Do not** add a `public/404.html` file — Cloudflare Pages automatically serves `index.html` for unknown routes (SPA deep-link fallback) only when no `404.html` exists at the root.

### Opening the World (Phase 5 launch checklist, in this order)
1. Read `/terms` and `/privacy` (`src/pages/Legal.tsx`) and correct anything you don't agree with. They promise to delete an account on request: do that in the Firebase console (Authentication, then the user's documents and Cloudinary photos).
2. Deploy rules and indexes: `npx firebase deploy --only firestore --project <id>`. Wait until both indexes show **Enabled** (Firestore → Indexes).
3. Set up the moderation key (below) and run `npm run moderate` once.
4. In Cloudflare Pages (Production variables) set `VITE_CONTACT_EMAIL` to an address you're happy to make public and `VITE_WORLD_OPEN` to `true`, then redeploy. Set it back to `false` and redeploy to close the World again.

### Moderating the World
1. Firebase console → Project settings → Service accounts → **Generate new private key**. This key can read and change everything in the database: never commit, send or upload it.
2. Save it as `.sagebook/admin-key.json` in your user folder (or point `SAGEBOOK_ADMIN_KEY` at it).
3. `npm run moderate` lists open reports; `npm run moderate help` lists the commands (`hide`, `unhide`, `dismiss`, `remove` for one reply, `block`, `unblock`). To try it on the emulator, set `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`.

### Cloudinary
1. Create an **unsigned upload preset** with fixed dimensions/compression settings so uploads don't rely on on-the-fly URL transformations.
2. Put your cloud name and preset name in `.env.local` (`VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_UPLOAD_PRESET`).

---

## 4. Common Commands

```bash
npm run dev          # Start Vite dev server
npm run build        # Typecheck + production build (dist/)
npm run preview      # Preview production build locally
npm test             # Run unit tests (Vitest — src/engine/scaler.test.ts, units, etc.)
npm run typecheck    # TypeScript typecheck (tsc --noEmit)
npm run emulators    # Local Firebase Auth + Firestore emulators (needs Java)
```

### Local development without a Firebase project
1. `npm run emulators` (Auth on 9099, Firestore on 8080; data resets when stopped).
2. Create `.env.development.local` (git-ignored) with placeholder Firebase values and `VITE_USE_EMULATORS=true` — see `.env.example`.
3. `npm run dev`. The app signs in as an emulator guest; `firestore.rules` is enforced exactly as in production.

Without any Firebase config the app shows a "Sagebook isn't configured" page instead of a blank screen.

### UI stack (interim until Phase 3)
- **shadcn/ui** (`components.json`, style `radix-nova`, Radix + Lucide). Add primitives with `npx shadcn add <name>`; they land in `src/components/ui/`. Installed: button, input, label, card, badge, dialog, popover, skeleton, sonner. The sonner wrapper is edited to drop `next-themes` (Next.js-only).
- **Routing**: a small History API router in `src/hooks/useRoute.ts` (+ `src/components/Link.tsx`) for the 9 routes in `docs/UI-PLAN.md` §1; swap for react-router if the redesign needs nested routes.
- **State lives in hooks/services**, components only render: `useAuthState`/`useUser`, `useCookbooks`, `useOnline`, `useRoute`, `useTimers` (store in `src/services/timers.ts`).
- **PWA** (`vite-plugin-pwa`, `generateSW`): manifest + placeholder icons in `public/`, offline precache, SPA navigation fallback to `index.html` except `/api/*`. `registerType: 'autoUpdate'`: a new version takes over at once, and `src/services/update.ts` reloads the page when nothing can be lost, never mid-cook. Don't go back to 'prompt' without a prompt: it kept old versions until every tab was closed. **Never add `public/404.html`.**

### Firestore rules tests
```bash
npm run test:rules   # Starts the Firestore emulator, runs tests/firestore.rules.test.ts, stops it
```
- Needs **Java 11+ on `PATH`** (the emulator is a Java app; the first run downloads its JAR). On Windows, the Microsoft Build of OpenJDK zip works without an installer: unpack it and add its `bin` folder to `PATH`.
- Uses the offline demo project `demo-sagebook` (no Firebase login, no cloud calls) and the emulator config in `firebase.json`.
- `npm test` skips these tests, so unit tests still run without Java.
- Run it after **any** change to `firestore.rules`; add a test for every new rule or query.

**Why Vite 7 + `@rollup/wasm-node`:** Windows Smart App Control blocks the unsigned native binaries of Vite 8's rolldown and Rollup. Rolldown's WASM fallback can't read files on Windows, so `package.json` pins Vite 7 and overrides `rollup` with its WASM build (`"overrides": { "rollup": "npm:@rollup/wasm-node@^4" }`). The override also applies on Cloudflare's Linux builds (slightly slower, still seconds). To return to native builds once Smart App Control is off, remove the `overrides` entry and reinstall.

`functions/api/import.ts` is covered by `npm test` (`tests/import.test.ts`, mocked `fetch`); the test lives outside `functions/` because every file there becomes a route. `npm run dev` serves `/api/import` by running the Function in Node (a dev-only middleware in `vite.config.ts`), so the editor's `Import from a link` works locally against real sites. To run it in Cloudflare's own runtime instead:
```bash
npm run build
npx wrangler pages dev dist
```
Wrangler is not a project dependency (npx downloads it) and runs the native `workerd` binary, which Windows Smart App Control may block.

**The Sage locally.** `npm run dev` serves `/api/sage/tidy` and `/api/sage/ask` through a dev-only middleware in `vite.config.ts` with an in-memory daily cap and the Auth emulator's tokens. There is no Workers AI in Node, so it answers `not_configured`, unless you start the dev server with `SAGE_FAKE_AI=1` (the `sagebook-dev-fake-sage` launch config, port 5174), which streams a canned answer marked "(sample)" for UI work. For the real model run `npx wrangler pages dev dist --ai AI --kv SAGE_KV` after `npx wrangler login`; this uses your account's daily Workers AI allowance even locally.

---

## 5. Mobile PWA Testing Checklist
- **Wake Lock & Notifications (iOS):** Install the preview/production URL to the iOS Home Screen (`Share → Add to Home Screen`). Web Notifications require iOS 16.4+ for installed PWAs; verify the in-app banner fallback works on unsupported browsers.
- **Notification Permission Timing:** Trigger permission request only when the user starts their first timer — never on initial app load.
- **Offline Persistence:** Load a cookbook, toggle Airplane Mode, reload, and verify recipes and Cooking Mode timers continue working.

---

## 6. Troubleshooting
- **`signInWithRedirect` fails on Safari / custom domains:** Use `signInWithPopup` exclusively.
- **`auth/credential-already-in-use` during account linking:** Expected when the user already signed in elsewhere; the account merge in `src/services/account.ts` handles it.
- **Pages Function fails intermittently on large blogs:** Check CPU time (10 ms Workers Free limit). Confirm no HTML parser is imported and the response cap/early stream bailout is active.
