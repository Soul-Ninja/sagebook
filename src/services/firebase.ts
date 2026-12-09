import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  linkWithPopup,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  type User as AuthUser,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  getDocs,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  where,
} from 'firebase/firestore';
import type { Backup } from '../schemas/recipe';
import type { CookEvent, Cookbook, Recipe } from '../types/recipe';

const env = import.meta.env;

export const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
});

export const auth = getAuth(app);

// IndexedDB cache shared across tabs: reads work offline and writes queue until reconnect.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

/**
 * Resolves with the signed-in user, creating an anonymous account on first visit.
 * Anonymous auto-clean-up is OFF in Identity Platform, so this account persists until the user claims it.
 */
export function ensureSignedIn(): Promise<AuthUser> {
  return new Promise((resolve, reject) => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        unsubscribe();
        if (user) resolve(user);
        else signInAnonymously(auth).then((cred) => resolve(cred.user), reject);
      },
      reject,
    );
  });
}

/**
 * Google sign-in, popup only (redirect breaks on Safari/mobile with non-Firebase domains).
 * An anonymous user is linked instead of replaced, so their uid and data are kept.
 * Rethrows `auth/credential-already-in-use` (the Google account already has its own uid):
 * the caller must route that to the account-merge utility (Phase 3) instead of signing in, or the anonymous data is orphaned.
 */
export async function signInWithGoogle(): Promise<AuthUser> {
  const provider = new GoogleAuthProvider();
  const current = auth.currentUser;
  const cred = current?.isAnonymous ? await linkWithPopup(current, provider) : await signInWithPopup(auth, provider);
  return cred.user;
}

export const CLAIM_NUDGE_DAYS = 20;
const DAY_MS = 86_400_000;

/**
 * True once an unclaimed (anonymous) account is ~20 days old: time to nudge "Claim your account".
 * Measured from account creation, since an anonymous user never signs in again to refresh lastSignInTime.
 */
export function shouldNudgeClaim(
  user: Pick<AuthUser, 'isAnonymous' | 'metadata'>,
  now: number = Date.now(),
): boolean {
  const created = Date.parse(user.metadata.creationTime ?? '');
  return user.isAnonymous && Number.isFinite(created) && now - created >= CLAIM_NUDGE_DAYS * DAY_MS;
}

/** Everything the user owns, including soft-deleted recipes, in the backupSchema shape. */
export async function buildBackup(user: AuthUser): Promise<Backup> {
  const owned = async <T>(name: string, field: 'ownerId' | 'authorId') =>
    (await getDocs(query(collection(db, name), where(field, '==', user.uid)))).docs.map(
      (d) => ({ ...d.data(), id: d.id }) as T,
    );

  const [cookbooks, recipes, events] = await Promise.all([
    owned<Cookbook>('cookbooks', 'ownerId'),
    owned<Recipe>('recipes', 'authorId'),
    owned<CookEvent>('events', 'ownerId'),
  ]);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    user: {
      uid: user.uid,
      displayName: user.displayName,
      email: user.email,
      photoURL: user.photoURL,
      isAnonymous: user.isAnonymous,
      createdAt: Timestamp.fromDate(new Date(user.metadata.creationTime ?? Date.now())),
    },
    cookbooks,
    recipes,
    events,
  };
}

/** "Download my data": saves the backup as a JSON file. Firestore Timestamps serialize as { seconds, nanoseconds }. */
export async function downloadMyData(user: AuthUser): Promise<void> {
  const blob = new Blob([JSON.stringify(await buildBackup(user), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), {
    href: url,
    download: `sagebook-backup-${new Date().toISOString().slice(0, 10)}.json`,
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000); // revoking synchronously can cancel the download in Firefox/Safari
}
