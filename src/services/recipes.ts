// Firestore writes for cookbooks and recipes. Every write goes through commit() so screens can tell
// "synced" from "saved on this device" (offline writes stay queued in the Firestore cache).
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/services/firebase';
import { postSnapshot } from '@/lib/world';
import type { Recipe, RecipeDraft } from '@/types/recipe';

export type CommitResult = 'synced' | 'pending';

/**
 * Waits briefly for the server. Still unacknowledged → 'pending' (the write is safe in the local cache
 * and syncs later); a later server rejection is passed to onLateError so it isn't lost silently.
 */
export async function commit(
  write: Promise<unknown>,
  onLateError: (e: unknown) => void = console.error,
  waitMs = 4000,
): Promise<CommitResult> {
  const result = await Promise.race([
    write.then(() => 'synced' as const),
    new Promise<'pending'>((resolve) => setTimeout(() => resolve('pending'), waitMs)),
  ]);
  if (result === 'pending') write.catch(onLateError);
  return result;
}

export const newRecipeId = () => doc(collection(db, 'recipes')).id;

/** Creates or overwrites a recipe; updatedAt is stamped with server time (rules require it). */
export function saveRecipe(draft: RecipeDraft) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'recipes', draft.id), { ...draft, updatedAt: serverTimestamp() });
  // A published recipe's public copy changes in the same batch, so the two never disagree.
  if (draft.published) batch.update(doc(db, 'posts', draft.id), { ...postSnapshot(draft, deleteField()), updatedAt: serverTimestamp() });
  return commit(batch.commit());
}

const patchRecipe = (id: string, patch: Record<string, unknown>) =>
  commit(updateDoc(doc(db, 'recipes', id), { ...patch, updatedAt: serverTimestamp() }));

/** Takes the recipe out of the world: its public copy goes in the same batch. */
function withdraw(id: string, patch: Record<string, unknown> = {}) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'recipes', id), { ...patch, published: deleteField(), updatedAt: serverTimestamp() });
  batch.delete(doc(db, 'posts', id));
  return commit(batch.commit());
}
export const unpublishRecipe = (id: string) => withdraw(id);

/** Soft delete: the tombstone keeps events and shared cookbooks from dangling. Restoring brings it back private. */
export const deleteRecipe = ({ id, published }: Pick<Recipe, 'id' | 'published'>) =>
  published ? withdraw(id, { deleted: true }) : patchRecipe(id, { deleted: true });
export const restoreRecipe = (id: string) => patchRecipe(id, { deleted: false });
export const moveRecipe = (id: string, cookbookId: string) => patchRecipe(id, { cookbookId });

export function createCookbook(ownerId: string, title: string, id = doc(collection(db, 'cookbooks')).id) {
  return commit(
    setDoc(doc(db, 'cookbooks', id), {
      id,
      ownerId,
      title: title.trim(),
      description: '',
      visibility: 'private',
      collaboratorIds: [],
      shareTokens: {},
    }),
  );
}

export const renameCookbook = (id: string, title: string) =>
  commit(updateDoc(doc(db, 'cookbooks', id), { title: title.trim() }));

/** Permanent. Callers only offer it for an empty cookbook that isn't the user's last one. */
export const deleteCookbook = (id: string) => commit(deleteDoc(doc(db, 'cookbooks', id)));

/**
 * First run: give a new user "My Cookbook" so they can add a recipe straight away.
 * Deterministic id, so two tabs racing on first launch write the same document.
 */
export async function ensureDefaultCookbook(uid: string): Promise<void> {
  const existing = await getDocs(query(collection(db, 'cookbooks'), where('ownerId', '==', uid), limit(1)));
  if (existing.empty) await createCookbook(uid, 'My Cookbook', `${uid}-default`);
}
