/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    {
      // Dev only: runs the importer Pages Function in Node, so /new can import without Wrangler.
      name: 'dev-api-import',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use('/api/import', async (req, res, next) => {
          try {
            const fn = (await server.ssrLoadModule('/functions/api/import.ts')) as typeof import('./functions/api/import');
            const r = await fn.onRequestGet({ request: new Request(new URL(req.originalUrl ?? '/', 'http://localhost')) });
            res.statusCode = r.status;
            r.headers.forEach((v, k) => res.setHeader(k, v));
            res.end(await r.text());
          } catch (e) {
            next(e);
          }
        });
      },
    },
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt' without a prompt UI: a new version waits and activates on the next app launch,
      // so an update never reloads the page mid-cook ('autoUpdate' would).
      registerType: 'prompt',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Sagebook',
        short_name: 'Sagebook',
        description: 'Your personal cookbook with smart scaling and hands-free cooking.',
        theme_color: '#3b2a1a',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png}', 'assets/geist-latin-wght-*.woff2'], // other font subsets load on demand
        // SPA offline fallback to index.html, but never for the Pages Functions API (Phase 1B importer).
        navigateFallbackDenylist: [/^\/api\//],
        importScripts: ['sw-notify.js'], // notification click → focus the app
      },
    }),
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Rules tests need the emulator; they run via `npm run test:rules`.
  test: { passWithNoTests: true, exclude: [...configDefaults.exclude, 'tests/firestore.rules.test.ts'] },
});
