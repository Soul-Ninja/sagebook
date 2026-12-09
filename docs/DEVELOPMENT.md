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
5. Enable **Cloud Firestore** in production mode and deploy `firestore.rules`.

### Cloudflare Pages
1. Connect the Git repository to Cloudflare Pages.
2. Build command: `npm run build` · Output directory: `dist`.
3. **Do not** add a `public/404.html` file — Cloudflare Pages automatically serves `index.html` for unknown routes (SPA deep-link fallback) only when no `404.html` exists at the root.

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
```

### Firestore rules tests
```bash
npm run test:rules   # Starts the Firestore emulator, runs tests/firestore.rules.test.ts, stops it
```
- Needs **Java 11+ on `PATH`** (the emulator is a Java app; the first run downloads its JAR). On Windows, the Microsoft Build of OpenJDK zip works without an installer: unpack it and add its `bin` folder to `PATH`.
- Uses the offline demo project `demo-sagebook` (no Firebase login, no cloud calls) and the emulator config in `firebase.json`.
- `npm test` skips these tests, so unit tests still run without Java.
- Run it after **any** change to `firestore.rules`; add a test for every new rule or query.

**Why Vite 7 + `@rollup/wasm-node`:** Windows Smart App Control blocks the unsigned native binaries of Vite 8's rolldown and Rollup. Rolldown's WASM fallback can't read files on Windows, so `package.json` pins Vite 7 and overrides `rollup` with its WASM build (`"overrides": { "rollup": "npm:@rollup/wasm-node@^4" }`). The override also applies on Cloudflare's Linux builds (slightly slower, still seconds). To return to native builds once Smart App Control is off, remove the `overrides` entry and reinstall.

For testing `functions/api/import.ts` locally:
```bash
npx wrangler pages dev dist
```

---

## 5. Mobile PWA Testing Checklist
- **Wake Lock & Notifications (iOS):** Install the preview/production URL to the iOS Home Screen (`Share → Add to Home Screen`). Web Notifications require iOS 16.4+ for installed PWAs; verify the in-app banner fallback works on unsupported browsers.
- **Notification Permission Timing:** Trigger permission request only when the user starts their first timer — never on initial app load.
- **Offline Persistence:** Load a cookbook, toggle Airplane Mode, reload, and verify recipes and Cooking Mode timers continue working.

---

## 6. Troubleshooting
- **`signInWithRedirect` fails on Safari / custom domains:** Use `signInWithPopup` exclusively.
- **`auth/credential-already-in-use` during account linking:** Expected when the user already signed in elsewhere; route through the account-merge utility (`src/services/firebase.ts`).
- **Pages Function fails intermittently on large blogs:** Check CPU time (10 ms Workers Free limit). Confirm no HTML parser is imported and the response cap/early stream bailout is active.
