import { defineConfig } from 'vitest/config';

// Rules tests need the Firestore emulator: run via `npm run test:rules`, not `npm test`.
export default defineConfig({
  test: {
    include: ['tests/firestore.rules.test.ts'],
    testTimeout: 15_000,
    fileParallelism: false,
  },
});
