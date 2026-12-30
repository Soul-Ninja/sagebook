// Signing in and up. A guest who makes a new account keeps their uid and data (the login is linked to it). A guest who
// signs in to an account that exists brings their recipes along: copy, check, then delete the guest's own.
import { deleteApp, initializeApp, FirebaseError } from 'firebase/app';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  inMemoryPersistence,
  initializeAuth,
  linkWithCredential,
  linkWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  type User,
  type UserCredential,
} from 'firebase/auth';
import { collection, doc, getDocsFromServer, getFirestore, query, serverTimestamp, where, writeBatch, type Firestore } from 'firebase/firestore';
import { app, auth, db, connectEmulators } from '@/services/firebase';
import { KEYS, localKeys, readLocal, writeLocal } from '@/services/device';
import type { Cookbook, Recipe } from '@/types/recipe';

/** What a guest is bringing into another account, kept on the device until it has arrived. */
export interface Move {
  from: string;
  cookbooks: Pick<Cookbook, 'id' | 'title' | 'description'>[];
  /** Live ones only: the rules refuse a new recipe that is already deleted. */
  recipes: Omit<Recipe, 'updatedAt'>[];
  /** Old id → new id, fixed up front so a move that is cut off can carry on without making doubles. */
  ids: Record<string, string>;
}

export interface SignedIn {
  user: User;
  /** Recipes brought along; null = signed in, but they are still waiting on this device. */
  moved: number | null;
  ids: Record<string, string>;
}

const mine = async <T>(name: 'cookbooks' | 'recipes', uid: string, from: Firestore = db) =>
  (await getDocsFromServer(query(collection(from, name), where(name === 'recipes' ? 'authorId' : 'ownerId', '==', uid)))).docs.map((d) => ({ ...d.data(), id: d.id }) as T);

/** shortcut: events have no screen yet, so a guest has none; bring them along here once Phase 2 of PROJECT.md is built. */
async function readGuest(uid: string): Promise<Move> {
  const [cookbooks, all] = await Promise.all([mine<Cookbook>('cookbooks', uid), mine<Recipe>('recipes', uid)]);
  const recipes = all.filter((r) => !r.deleted).map(({ updatedAt: _stamped, ...r }) => r);
  return {
    from: uid,
    cookbooks: cookbooks.map(({ id, title, description }) => ({ id, title, description })),
    recipes,
    ids: Object.fromEntries([...cookbooks, ...recipes].map(({ id }) => [id, doc(collection(db, 'recipes')).id])),
  };
}

/** Where everything goes: a cookbook with the same name as one of theirs joins it, others are added. Theirs never change. */
export function planMove(move: Move, uid: string, theirs: Pick<Cookbook, 'id' | 'title'>[]) {
  const ids: Record<string, string> = { ...move.ids, [move.from]: uid };
  const name = (title: string) => title.trim().toLowerCase();
  const cookbooks: Cookbook[] = [];
  for (const c of move.cookbooks) {
    const same = theirs.find((t) => t.id === ids[c.id] || name(t.title) === name(c.title));
    const automatic = c.id === `${move.from}-default` && !move.recipes.some((r) => r.cookbookId === c.id);
    if (same) ids[c.id] = same.id;
    else if (automatic) ids[c.id] = theirs[0]?.id ?? `${uid}-default`; // every guest gets one; an empty one isn't worth bringing
    else cookbooks.push({ ...c, id: ids[c.id]!, ownerId: uid, visibility: 'private', collaboratorIds: [], shareTokens: {} });
  }
  const recipes = move.recipes.map((r) => ({ ...r, id: ids[r.id]!, authorId: uid, cookbookId: ids[r.cookbookId] ?? theirs[0]?.id ?? `${uid}-default` }));
  return { ids, cookbooks, recipes };
}

/** Swaps old ids for new ones in a stored value or address. */
export const withNewIds = (text: string, ids: Record<string, string>) =>
  Object.keys(ids).sort((a, b) => b.length - a.length).reduce((t, id) => t.replaceAll(id, ids[id]!), text); // longest first: "{uid}-default" holds "{uid}"

/** Unsaved drafts, scaler settings and cooking progress on this device follow the recipes. */
function moveDeviceState(ids: Record<string, string>) {
  for (const key of localKeys('sagebook.')) {
    if (key === KEYS.move) continue;
    const raw = localStorage.getItem(key)!;
    const [newKey, value] = [withNewIds(key, ids), withNewIds(raw, ids)];
    if (newKey === key && value === raw) continue;
    if (newKey !== key) writeLocal(key, undefined);
    writeLocal(newKey, JSON.parse(value));
  }
}

// Each new recipe costs a rules lookup of its cookbook, and a batch may make 20 lookups.
const PER_BATCH = 10;
const batches = async <T>(items: T[], to: Firestore, add: (batch: ReturnType<typeof writeBatch>, item: T) => void) => {
  for (let i = 0; i < items.length; i += PER_BATCH) {
    const batch = writeBatch(to);
    items.slice(i, i + PER_BATCH).forEach((item) => add(batch, item));
    await batch.commit();
  }
};

/** Puts the waiting recipes into the signed-in account. Safe to run again after being cut off. */
async function finishMove(uid: string): Promise<{ moved: number; ids: Record<string, string> }> {
  const move = readLocal<Move | null>(KEYS.move, null);
  if (!move || move.from === uid) { // the guest became this very account, so nothing has to move
    writeLocal(KEYS.move, undefined);
    return { moved: 0, ids: {} };
  }
  const plan = planMove(move, uid, await mine<Cookbook>('cookbooks', uid));
  await batches(plan.cookbooks, db, (b, c) => b.set(doc(db, 'cookbooks', c.id), c));
  if (plan.recipes.length) {
    const missing = async () => {
      const there = new Set((await mine<Recipe>('recipes', uid)).map((r) => r.id));
      return plan.recipes.filter((r) => !there.has(r.id));
    };
    await batches(await missing(), db, (b, r) => b.set(doc(db, 'recipes', r.id), { ...r, updatedAt: serverTimestamp() }));
    if ((await missing()).length) throw new Error('Some recipes did not arrive');
  }
  moveDeviceState(plan.ids);
  writeLocal(KEYS.move, undefined);
  return { moved: plan.recipes.length, ids: plan.ids };
}

/** Deletes the guest's copies and the guest account, through a second connection still signed in as the guest. */
async function removeGuest(guest: User, move: Move) {
  const second = initializeApp(app.options, 'guest');
  try {
    const guestAuth = initializeAuth(second, { persistence: inMemoryPersistence });
    const guestDb = getFirestore(second);
    connectEmulators(guestAuth, guestDb);
    await guestAuth.updateCurrentUser(guest);
    const recipes = await mine<Recipe>('recipes', guest.uid, guestDb); // deleted ones too
    await batches(recipes, guestDb, (b, r) => b.delete(doc(guestDb, 'recipes', r.id)));
    await batches(move.cookbooks, guestDb, (b, c) => b.delete(doc(guestDb, 'cookbooks', c.id)));
    await deleteUser(guestAuth.currentUser!);
  } finally {
    await deleteApp(second);
  }
}

let entering = false;

/** Signs in to an account that exists. A guest's recipes are noted down first, since only the guest may read them. */
async function enter(signIn: () => Promise<UserCredential>): Promise<SignedIn> {
  const guest = auth.currentUser;
  if (!guest?.isAnonymous) return { user: (await signIn()).user, moved: 0, ids: {} };
  entering = true;
  try {
    const move = await readGuest(guest.uid);
    writeLocal(KEYS.move, move);
    let user: User;
    try {
      user = (await signIn()).user;
    } catch (e) {
      writeLocal(KEYS.move, undefined);
      throw e;
    }
    try {
      const done = await finishMove(user.uid);
      // Tidying up only: whatever is left is private and out of reach.
      await removeGuest(guest, move).catch((e) => console.warn('Could not remove the old guest account', e));
      return { user, ...done };
    } catch (e) {
      console.error(e);
      return { user, moved: null, ids: {} };
    }
  } finally {
    entering = false;
  }
}

/** Finishes a move that was cut off (closed tab, lost connection). Returns how many recipes arrived. */
export async function resumeMove(user: User): Promise<number> {
  if (entering || user.isAnonymous || !readLocal(KEYS.move, null)) return 0;
  entering = true;
  try {
    return (await finishMove(user.uid)).moved;
  } finally {
    entering = false;
  }
}

/** Popup only: a redirect breaks on Safari and phones with a domain that isn't Firebase's. */
export async function signInWithGoogle(): Promise<SignedIn> {
  const provider = new GoogleAuthProvider();
  const guest = auth.currentUser;
  if (!guest?.isAnonymous) return { user: (await signInWithPopup(auth, provider)).user, moved: 0, ids: {} };
  try {
    return { user: (await linkWithPopup(guest, provider)).user, moved: 0, ids: {} };
  } catch (e) {
    // The Google account, or its email address, already has a Sagebook account.
    const known = e instanceof FirebaseError && ['auth/credential-already-in-use', 'auth/email-already-in-use'].includes(e.code);
    const credential = known ? GoogleAuthProvider.credentialFromError(e) : null;
    if (!credential) throw e;
    return enter(() => signInWithCredential(auth, credential));
  }
}

export const signInWithEmail = (email: string, password: string) => enter(() => signInWithEmailAndPassword(auth, email, password));

/** A new account. The confirmation email is sent too; if that fails, Settings offers it again. */
export async function createAccount(email: string, password: string): Promise<SignedIn> {
  const guest = auth.currentUser;
  const { user } = guest?.isAnonymous
    ? await linkWithCredential(guest, EmailAuthProvider.credential(email, password))
    : await createUserWithEmailAndPassword(auth, email, password);
  await sendEmailVerification(user).catch(console.error);
  return { user, moved: 0, ids: {} };
}

export const sendReset = (email: string) => sendPasswordResetEmail(auth, email);
export const sendConfirmation = (user: User) => sendEmailVerification(user);

/** Asks Firebase whether the address is confirmed by now. The fresh token carries the answer to the rules and the Sage. */
export async function checkConfirmed(user: User): Promise<boolean> {
  await user.reload();
  if (user.emailVerified) await user.getIdToken(true);
  return user.emailVerified;
}

/** Sharing and liking need someone we can tell apart: not a guest, and with an address that is really theirs. */
export const isMember = (user: Pick<User, 'isAnonymous' | 'emailVerified'>) => !user.isAnonymous && user.emailVerified;

const MESSAGES: Record<string, string> = {
  'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups for Sagebook, then try again.',
  'auth/email-already-in-use': 'This email already has an account. Sign in instead, or use Google if you joined with it.',
  'auth/invalid-credential': "That email and password don't match. If you joined with Google, use the Google button.",
  'auth/invalid-email': 'That email address doesn’t look right.',
  'auth/weak-password': 'Choose a longer password.',
  'auth/password-does-not-meet-requirements': 'Choose a stronger password: longer, with letters and numbers.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes, or reset your password.',
  'auth/network-request-failed': "Couldn't connect. Check your connection and try again.",
  'auth/user-disabled': 'This account has been switched off.',
  'auth/operation-not-allowed': 'Email sign-in isn’t switched on for this site yet. Use Google for now.',
};
MESSAGES['auth/user-not-found'] = MESSAGES['auth/wrong-password'] = MESSAGES['auth/invalid-credential']!;

/** What to tell the cook; null when they closed the window themselves. */
export function signInMessage(e: unknown): string | null {
  const code = e instanceof FirebaseError ? e.code : '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null;
  return MESSAGES[code] ?? "That didn't work. Check your connection and try again.";
}
