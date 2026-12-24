import { defineConfig } from 'vitest/config';

// Rules tests need the Firestore emulator: run via `npm run test:rules`, not `npm test`.
export default defineConfig({
  test: {
    include: ['tests/firestore.rules.test.ts'],
    testTimeout: 15_000,
    hookTimeout: 30_000, // a cold emulator can take over 10 s to compile the rules
    fileParallelism: false,
  },
});
