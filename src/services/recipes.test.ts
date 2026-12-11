import { describe, expect, test, vi } from 'vitest';

vi.hoisted(() => vi.stubEnv('VITE_FIREBASE_API_KEY', 'test-key'));
const { commit } = await import('./recipes');

describe('commit', () => {
  test('a write the server confirms in time is synced', async () => {
    await expect(commit(Promise.resolve())).resolves.toBe('synced');
  });

  test('a write still queued after the wait is pending, not failed', async () => {
    await expect(commit(new Promise(() => {}), undefined, 10)).resolves.toBe('pending');
  });

  test('a fast rejection fails the commit', async () => {
    const err = new Error('permission-denied');
    await expect(commit(Promise.reject(err))).rejects.toBe(err);
  });

  test('a rejection after the wait reaches onLateError instead of vanishing', async () => {
    let reject!: (e: unknown) => void;
    const late = vi.fn();
    const result = await commit(new Promise((_, r) => (reject = r)), late, 10);
    expect(result).toBe('pending');
    const err = new Error('rejected later');
    reject(err);
    await vi.waitFor(() => expect(late).toHaveBeenCalledWith(err));
  });
});
