import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  signOut,
  type Auth,
  type User as AuthUser,
} from 'firebase/auth';
import {
  Timestamp,
  clearIndexedDbPersistence,
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  terminate,
  waitForPendingWrites,
  where,
  type Firestore,
} from 'firebase/firestore';
import { WORLD_OPEN } from '../lib/world';
import type { Backup } from '../schemas/recipe';
import { KEYS, localKeys, readLocal, writeLocal } from './device';
import type { CookEvent, Cookbook, Profile, Recipe } from '../types/recipe';

const env = import.meta.env;

export const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID,
});

export const auth = getAuth(app);

// IndexedDB cache shared across tabs: reads work offline and writes queue until reconnect.
export const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true, // optional fields left undefined are simply not written
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

/** Local development without a Firebase project: `npm run emulators` + VITE_USE_EMULATORS=true. */
export function connectEmulators(auth: Auth, db: Firestore) {
  if (!env.DEV || env.VITE_USE_EMULATORS !== 'true') return;
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
connectEmulators(auth, db);

// Google Analytics: deployed builds only, and only when a measurement ID is set. Loaded as its own chunk so it
// never delays the app; isSupported() is false where cookies/IndexedDB are blocked.
if (env.PROD && env.VITE_FIREBASE_MEASUREMENT_ID) {
  void import('firebase/analytics').then(async ({ getAnalytics, isSupported }) => {
    if (await isSupported()) getAnalytics(app);
  });
}

/** The account that just signed out here, still stored: seen once in testing. It must never open again by itself. */
export const isLeftover = (user: AuthUser) => !user.isAnonymous && readLocal(KEYS.signedOut, false);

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
        if (user && !isLeftover(user)) return resolve(user);
        (user ? signOut(auth) : Promise.resolve())
          .then(() => signInAnonymously(auth))
          .then((cred) => {
            writeLocal(KEYS.signedOut, undefined);
            resolve(cred.user);
          }, reject);
      },
      reject,
    );
  });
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

  const [cookbooks, recipes, events, profile] = await Promise.all([
    owned<Cookbook>('cookbooks', 'ownerId'),
    owned<Recipe>('recipes', 'authorId'),
    owned<CookEvent>('events', 'ownerId'),
    WORLD_OPEN && !user.isAnonymous ? getDoc(doc(db, 'profiles', user.uid)).then((d) => d.data() as Profile | undefined) : undefined,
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
    ...(profile && { profile }),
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

/**
 * Signs a claimed (non-guest) account out and wipes this device's cached copy (shared-device privacy).
 * Refuses while writes are still queued offline, or a guest's recipes are still on their way in: clearing would lose them.
 */
export async function signOutAndClear(): Promise<'done' | 'unsynced'> {
  const synced = await Promise.race([
    waitForPendingWrites(db).then(() => true),
    new Promise<false>((resolve) => setTimeout(() => resolve(false), 5000)),
  ]);
  if (!synced || readLocal(KEYS.move, null)) return 'unsynced';
  await signOut(auth);
  await terminate(db);
  await clearIndexedDbPersistence(db);
  // Drafts and cooking progress are this account's, and the next one couldn't save them. Settings are the device's own.
  for (const key of localKeys('sagebook.')) if (/^sagebook\.(draft|view|cook|timers)/.test(key)) writeLocal(key, undefined);
  writeLocal(KEYS.signedOut, true);
  writeLocal(KEYS.member, undefined);
  location.assign('/'); // the landing page; going in again starts a new guest session
  return 'done';
}
