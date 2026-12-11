/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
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
