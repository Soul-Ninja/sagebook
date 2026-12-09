import { describe, expect, test, vi } from 'vitest';
import { shouldNudgeClaim } from './firebase';

// getAuth() throws on import without an API key; no network call is made in these tests.
vi.hoisted(() => vi.stubEnv('VITE_FIREBASE_API_KEY', 'test-key'));

const DAY = 86_400_000;
const created = Date.parse('2026-11-01T00:00:00Z');
const user = (isAnonymous: boolean, metadata: { creationTime?: string } = { creationTime: new Date(created).toUTCString() }) => ({
  isAnonymous,
  metadata,
});

describe('shouldNudgeClaim', () => {
  test('nudges an anonymous account from day 20', () => {
    expect(shouldNudgeClaim(user(true), created + 19.9 * DAY)).toBe(false);
    expect(shouldNudgeClaim(user(true), created + 20 * DAY)).toBe(true);
  });

  test('never nudges a claimed account', () => {
    expect(shouldNudgeClaim(user(false), created + 100 * DAY)).toBe(false);
  });

  test('does not nudge when creationTime is missing', () => {
    expect(shouldNudgeClaim(user(true, {}), created + 100 * DAY)).toBe(false);
  });
});
