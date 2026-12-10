import { FirebaseError } from 'firebase/app';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const m = vi.hoisted(() => {
  vi.stubEnv('VITE_FIREBASE_API_KEY', 'test-key');
  return {
    auth: { currentUser: null as null | { uid: string; isAnonymous: boolean } },
    linkWithPopup: vi.fn(),
    signInWithPopup: vi.fn(),
    signInWithCredential: vi.fn(),
    credentialFromError: vi.fn(() => ({ providerId: 'google.com' })),
    getDocs: vi.fn(),
  };
});

vi.mock('firebase/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('firebase/auth')>()),
  getAuth: () => m.auth,
  linkWithPopup: m.linkWithPopup,
  signInWithPopup: m.signInWithPopup,
  signInWithCredential: m.signInWithCredential,
  GoogleAuthProvider: Object.assign(class {}, { credentialFromError: m.credentialFromError }),
}));

vi.mock('firebase/firestore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('firebase/firestore')>()),
  getDocs: m.getDocs,
}));

const { signInWithGoogle } = await import('./firebase');

const guest = { uid: 'guest', isAnonymous: true };
const alreadyInUse = new FirebaseError('auth/credential-already-in-use', 'already in use');
const snapshot = (empty: boolean) => ({ empty });

beforeEach(() => {
  vi.clearAllMocks();
  m.auth.currentUser = guest;
});

describe('signInWithGoogle', () => {
  test('links a guest so their uid and data are kept', async () => {
    m.linkWithPopup.mockResolvedValue({ user: { uid: 'guest' } });
    await expect(signInWithGoogle()).resolves.toEqual({ uid: 'guest' });
    expect(m.signInWithCredential).not.toHaveBeenCalled();
  });

  test('second device: an empty guest signs in to the existing Google account', async () => {
    m.linkWithPopup.mockRejectedValue(alreadyInUse);
    m.getDocs.mockResolvedValue(snapshot(true));
    m.signInWithCredential.mockResolvedValue({ user: { uid: 'google-uid' } });
    await expect(signInWithGoogle()).resolves.toEqual({ uid: 'google-uid' });
  });

  test.each([
    ['recipes', [snapshot(false), snapshot(true)]],
    ['events', [snapshot(true), snapshot(false)]],
  ])('a guest with %s keeps the error instead of being stranded', async (_label, [recipes, events]) => {
    m.linkWithPopup.mockRejectedValue(alreadyInUse);
    m.getDocs.mockResolvedValueOnce(recipes).mockResolvedValueOnce(events);
    await expect(signInWithGoogle()).rejects.toBe(alreadyInUse);
    expect(m.signInWithCredential).not.toHaveBeenCalled();
  });

  test('other link errors (popup closed, blocked) are rethrown untouched', async () => {
    const closed = new FirebaseError('auth/popup-closed-by-user', 'closed');
    m.linkWithPopup.mockRejectedValue(closed);
    await expect(signInWithGoogle()).rejects.toBe(closed);
    expect(m.getDocs).not.toHaveBeenCalled();
  });

  test('a signed-in (non-guest) user just signs in with the popup', async () => {
    m.auth.currentUser = { uid: 'google-uid', isAnonymous: false };
    m.signInWithPopup.mockResolvedValue({ user: { uid: 'google-uid' } });
    await expect(signInWithGoogle()).resolves.toEqual({ uid: 'google-uid' });
    expect(m.linkWithPopup).not.toHaveBeenCalled();
  });
});
