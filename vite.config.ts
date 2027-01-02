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
            const r = await fn.onRequestGet({ request: new Request(new URL(req.originalUrl ?? '/', 'http://localhost')), env: { YOUTUBE_API_KEY: process.env.YOUTUBE_API_KEY } });
            res.statusCode = r.status;
            r.headers.forEach((v, k) => res.setHeader(k, v));
            res.end(await r.text());
          } catch (e) {
            next(e);
          }
        });
      },
    },
    {
      // Dev only: runs the Sage's Pages Functions in Node. No Workers AI here, so it answers "not switched on"
      // unless SAGE_FAKE_AI=1, which swaps in a canned, clearly-labelled sample answer for UI work.
      name: 'dev-api-sage',
      apply: 'serve',
      configureServer(server) {
        const store = new Map<string, string>();
        const kv = { get: async (k: string) => store.get(k) ?? null, put: async (k: string, v: string) => void store.set(k, v) };
        const fakeAi = {
          run: async (_model: string, input: Record<string, unknown>) => {
            if (input.audio) return { text: '(sample) 200 g macaroni, 2 tomatoes, boil and toss.' };
            const content = (input.messages as { content: string | { text?: string }[] }[]).at(-1)?.content ?? '';
            const text = typeof content === 'string' ? content : `Sample from ${content.length - 1} pictures\n200 g macaroni\n2 tomatoes, guessed\nBoil and toss.\n${content[0]?.text?.split(':\n')[1] ?? ''}`;
            const [, recipe, said = ''] = text.match(/^CURRENT RECIPE:\n([\s\S]*)\n\nTHE COOK SAYS:\n([\s\S]*?)(?:\n\nALWAYS TRUE [\s\S]*)?$/) ?? [];
            const rows = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
            const answer = recipe !== undefined
              ? said.includes('?')
                ? '(sample) Yes, that works. Tell me if you want it in the recipe.'
                : `(sample) Done, I made that change.\n\nRECIPE\n${recipe.startsWith('TITLE:') ? recipe.replace('- 1 cup cream', '- 1 cup coconut milk').replace('and cream', 'and coconut milk').replace('METHOD:', '- 1 tsp sample spice\nMETHOD:') : `TITLE: Sample curry\nSERVES: 2\nINGREDIENTS:\n- 500 g chicken\n- 1 cup cream\n- 2 onions\n- 0.5 tbsp oil\nMETHOD:\n1. Fry the onions: Heat 0.5 tbsp oil on medium flame. Add 2 chopped onions and fry for 8 minutes, until golden.\n2. Simmer: Add 500 g chicken, 1 cup cream and 1 cup water. Cook on low flame for 20 minutes.\nEQUIPMENT: heavy pan, wooden spoon\nTIPS:\n- Sample tip: rest it 5 minutes.\nSWAPS:\n- cream: coconut milk, lighter`}`
              : [
                  `TITLE: (sample) ${rows[0] ?? 'Recipe'}`,
                  'RIDDLE: A sample rhyme, not from the AI.',
                  'INGREDIENTS:',
                  ...rows.filter((l) => /^\d/.test(l)).map((l) => `- ${l}`),
                  'METHOD:',
                  ...rows.slice(1).filter((l) => !/^\d/.test(l)).map((l, i) => `${i + 1}. ${l}`),
                ].join('\n');
            const words = answer.split(/(?<=\s)/);
            return new ReadableStream({
              async pull(c) {
                await new Promise((r) => setTimeout(r, 40));
                const w = words.shift();
                c.enqueue(new TextEncoder().encode(w === undefined ? 'data: [DONE]\n\n' : `data: ${JSON.stringify({ response: w })}\n\n`));
                if (w === undefined) c.close();
              },
            });
          },
        };
        for (const name of ['tidy', 'ask', 'chat', 'listen', 'look', 'youtube']) server.middlewares.use(`/api/sage/${name}`, async (req, res, next) => {
          try {
            const fn = (await server.ssrLoadModule(`/functions/api/sage/${name}.ts`)) as typeof import('./functions/api/sage/tidy');
            const chunks: Buffer[] = [];
            for await (const c of req) chunks.push(c as Buffer);
            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
            const request = new Request(new URL(req.originalUrl ?? '/', 'http://localhost'), { method: req.method, headers, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined });
            const env = {
              SAGE_KV: kv,
              AI: process.env.SAGE_FAKE_AI === '1' ? fakeAi : undefined,
              VITE_FIREBASE_PROJECT_ID: process.env.VITE_FIREBASE_PROJECT_ID ?? 'demo-sagebook',
              AUTH_EMULATOR: 'true',
            };
            const r = await fn.onRequestPost({ request, env });
            res.statusCode = r.status;
            r.headers.forEach((v, k) => res.setHeader(k, v));
            if (r.body) for await (const chunk of r.body) res.write(chunk);
            res.end();
          } catch (e) {
            next(e);
          }
        });
      },
    },
    react(),
    tailwindcss(),
    VitePWA({
      // A new version takes over at once. This alone never reloads a page: src/services/update.ts does, when nothing can
      // be lost. ('prompt' without a prompt kept old versions until every tab was closed: seen live 2027-01-02.)
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Sagebook',
        short_name: 'Sagebook',
        description: 'Your personal cookbook with smart scaling and hands-free cooking.',
        theme_color: '#080808',
        background_color: '#ffc800',
        display: 'standalone',
        id: '/', // what installed copies are known by: never change it
        start_url: '/recipes',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png}', 'assets/londrina-solid-*.woff2', 'assets/atkinson-hyperlegible-next-latin-*.woff2'], // other font subsets load on demand
        // SPA offline fallback to index.html, but never for the Pages Functions API (Phase 1B importer).
        navigateFallbackDenylist: [/^\/api\//],
        // The recipe library is too big to fetch for everyone up front: each of its files stays once it has been opened.
        runtimeCaching: [{ urlPattern: ({ url, sameOrigin }) => sameOrigin && /^\/assets\/(?:index|recipes-\d+)-[\w-]+\.json$/.test(url.pathname), handler: 'CacheFirst', options: { cacheName: 'library', expiration: { maxEntries: 40 }, cacheableResponse: { statuses: [200] } } }],
        importScripts: ['sw-notify.js'], // notification click → focus the app
      },
    }),
  ],
  define: { __BUILT__: JSON.stringify(new Date().toISOString()) }, // shown in Settings → About
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Rules tests need the emulator; they run via `npm run test:rules`.
  test: { passWithNoTests: true, exclude: [...configDefaults.exclude, 'tests/firestore.rules.test.ts'] },
});
