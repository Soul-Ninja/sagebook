import { FirebaseError } from 'firebase/app';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const m = vi.hoisted(() => {
  vi.stubEnv('VITE_FIREBASE_API_KEY', 'test-key');
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() { return store.size; },
  });
  return {
    store,
    auth: { currentUser: null as null | { uid: string; isAnonymous: boolean } },
    linkWithPopup: vi.fn(),
    signInWithPopup: vi.fn(),
    signInWithCredential: vi.fn(),
    signInWithEmailAndPassword: vi.fn(),
    credentialFromError: vi.fn(() => ({ providerId: 'google.com' })),
    getDocsFromServer: vi.fn(),
    commit: vi.fn(async () => {}),
    set: vi.fn(),
  };
});

vi.mock('firebase/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('firebase/auth')>()),
  getAuth: () => m.auth,
  linkWithPopup: m.linkWithPopup,
  signInWithPopup: m.signInWithPopup,
  signInWithCredential: m.signInWithCredential,
  signInWithEmailAndPassword: m.signInWithEmailAndPassword,
  GoogleAuthProvider: Object.assign(class {}, { credentialFromError: m.credentialFromError }),
}));
vi.mock('firebase/firestore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('firebase/firestore')>()),
  getDocsFromServer: m.getDocsFromServer,
  writeBatch: () => ({ set: m.set, delete: vi.fn(), commit: m.commit }),
}));

const { isMember, planMove, resumeMove, signInMessage, signInWithEmail, signInWithGoogle, withNewIds } = await import('./account');
type Move = Parameters<typeof planMove>[0];

const guest = { uid: 'guest', isAnonymous: true };
const error = (code: string) => new FirebaseError(code, code);
const docs = (...all: { id: string }[]) => ({ docs: all.map((d) => ({ id: d.id, data: () => d })) });
const cookbook = (id: string, title = 'My Cookbook') => ({ id, title, description: '' });
const recipe = (id: string, cookbookId: string, over = {}) => ({ id, cookbookId, authorId: 'guest', title: id, ...over });

beforeEach(() => {
  vi.clearAllMocks();
  m.store.clear();
  m.auth.currentUser = guest;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('signInWithGoogle', () => {
  test('a new Google account is linked to the guest, who keeps their uid', async () => {
    m.linkWithPopup.mockResolvedValue({ user: { uid: 'guest' } });
    await expect(signInWithGoogle()).resolves.toMatchObject({ user: { uid: 'guest' }, moved: 0 });
    expect(m.signInWithCredential).not.toHaveBeenCalled();
  });

  test('other errors (window closed, blocked) are passed on and nothing is read', async () => {
    const closed = error('auth/popup-closed-by-user');
    m.linkWithPopup.mockRejectedValue(closed);
    await expect(signInWithGoogle()).rejects.toBe(closed);
    expect(m.getDocsFromServer).not.toHaveBeenCalled();
  });

  test('someone already signed in just signs in again', async () => {
    m.auth.currentUser = { uid: 'g', isAnonymous: false };
    m.signInWithPopup.mockResolvedValue({ user: { uid: 'g' } });
    await expect(signInWithGoogle()).resolves.toMatchObject({ user: { uid: 'g' } });
    expect(m.linkWithPopup).not.toHaveBeenCalled();
  });
});

describe('a guest signs in to an account that exists', () => {
  const guestHas = () => m.getDocsFromServer
    .mockResolvedValueOnce(docs(cookbook('guest-default')))
    .mockResolvedValueOnce(docs(recipe('r1', 'guest-default'), recipe('gone', 'guest-default', { deleted: true })));

  test.each(['auth/credential-already-in-use', 'auth/email-already-in-use'])('Google, %s: their recipes come along', async (code) => {
    m.linkWithPopup.mockRejectedValue(error(code));
    m.signInWithCredential.mockResolvedValue({ user: { uid: 'me' } });
    guestHas();
    m.store.set('sagebook.draft.r1', JSON.stringify({ id: 'r1', authorId: 'guest', cookbookId: 'guest-default' }));
    let arrived = docs();
    m.getDocsFromServer.mockResolvedValueOnce(docs(cookbook('me-default'))).mockImplementation(async () => arrived);
    m.commit.mockImplementation(async () => { arrived = docs(...m.set.mock.calls.map(([, d]) => d)); });

    const r = await signInWithGoogle();
    expect(r).toMatchObject({ user: { uid: 'me' }, moved: 1 });
    expect(m.set).toHaveBeenCalledTimes(1); // no deleted recipe, no second "My Cookbook"
    const id = r.ids.r1!;
    expect(m.set.mock.calls[0]![1]).toMatchObject({ id, authorId: 'me', cookbookId: 'me-default', title: 'r1' });
    expect(JSON.parse(m.store.get(`sagebook.draft.${id}`)!)).toEqual({ id, authorId: 'me', cookbookId: 'me-default' });
    expect(m.store.has('sagebook.draft.r1')).toBe(false);
    expect(m.store.has('sagebook.move')).toBe(false);
  });

  test('a wrong password leaves the guest and their data alone', async () => {
    guestHas();
    m.signInWithEmailAndPassword.mockRejectedValue(error('auth/invalid-credential'));
    await expect(signInWithEmail('a@example.com', 'x')).rejects.toThrow();
    expect(m.set).not.toHaveBeenCalled();
    expect(m.store.has('sagebook.move')).toBe(false);
  });

  test('cut off halfway: the recipes wait on the device, and carrying on makes no doubles', async () => {
    guestHas();
    m.signInWithEmailAndPassword.mockResolvedValue({ user: { uid: 'me' } });
    m.getDocsFromServer.mockRejectedValueOnce(error('unavailable'));
    await expect(signInWithEmail('a@example.com', 'x')).resolves.toMatchObject({ moved: null });
    const waiting = JSON.parse(m.store.get('sagebook.move')!) as Move;

    const there = docs({ id: waiting.ids.r1! }); // it had arrived after all
    m.getDocsFromServer.mockResolvedValueOnce(docs(cookbook('me-default'))).mockResolvedValue(there);
    await expect(resumeMove({ uid: 'me', isAnonymous: false } as never)).resolves.toBe(1);
    expect(m.set).not.toHaveBeenCalled();
    expect(m.store.has('sagebook.move')).toBe(false);
  });
});

describe('planMove', () => {
  const move = (over: Partial<Move> = {}): Move => ({ from: 'guest', cookbooks: [cookbook('guest-default')], recipes: [], ids: { 'guest-default': 'n1', soups: 'n2', r1: 'n3' }, ...over });

  test('an empty automatic cookbook is not brought along', () => {
    expect(planMove(move(), 'me', [{ id: 'x', title: 'Family' }])).toMatchObject({ cookbooks: [], ids: { 'guest-default': 'x', guest: 'me' } });
  });

  test('a cookbook they do not have is added, private, and theirs is never overwritten', () => {
    const p = planMove(move({ cookbooks: [cookbook('guest-default'), cookbook('soups', 'Soups')], recipes: [recipe('r1', 'guest-default')] as never }), 'me', [{ id: 'me-default', title: 'Family' }]);
    expect(p.cookbooks.map((c) => [c.id, c.title, c.ownerId, c.visibility])).toEqual([['n1', 'My Cookbook', 'me', 'private'], ['n2', 'Soups', 'me', 'private']]);
    expect(p.recipes[0]).toMatchObject({ id: 'n3', cookbookId: 'n1', authorId: 'me' });
  });
});

test('withNewIds swaps the longest id first', () => {
  expect(withNewIds('guest-default guest', { guest: 'me', 'guest-default': 'x' })).toBe('x me');
});

test('only a confirmed account can share and like', () => {
  expect([[true, false], [false, false], [false, true]].map(([isAnonymous, emailVerified]) => isMember({ isAnonymous: isAnonymous!, emailVerified: emailVerified! }))).toEqual([false, false, true]);
});

test('closing the window is not an error; anything unknown still says something', () => {
  expect(signInMessage(error('auth/popup-closed-by-user'))).toBeNull();
  expect(signInMessage(error('auth/wrong-password'))).toContain("don't match");
  expect(signInMessage(new Error('?'))).toContain('try again');
});
