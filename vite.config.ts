/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Rules tests need the emulator; they run via `npm run test:rules`.
  test: { passWithNoTests: true, exclude: [...configDefaults.exclude, 'tests/firestore.rules.test.ts'] },
});
