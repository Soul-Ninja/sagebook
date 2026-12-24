// Kitchen World writes: the public cook profile and publishing a recipe. Un-publishing lives in
// recipes.ts, because deleting a recipe does it too.
import { collection, deleteDoc, deleteField, doc, getDocs, query, serverTimestamp, setDoc, where, writeBatch } from 'firebase/firestore';
import { forkCopy, postSnapshot } from '@/lib/world';
import { db } from '@/services/firebase';
import { commit, newRecipeId, saveRecipe } from '@/services/recipes';
import type { Post, Profile, ProfileDraft, Recipe } from '@/types/recipe';

/** Publishes the recipe exactly as saved, under the cook's profile. Rejected if the recipe changed meanwhile. */
export function publishRecipe(recipe: Recipe, profile: Profile) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'recipes', recipe.id), { published: true, updatedAt: serverTimestamp() });
  batch.set(doc(db, 'posts', recipe.id), {
    ...postSnapshot(recipe),
    authorName: profile.displayName,
    authorPhoto: profile.photoUrl,
    publishedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    hidden: false,
  });
  return commit(batch.commit());
}

/** Saves a private copy, then counts the save. The count is a courtesy: if it fails, the copy is still theirs. */
export async function saveCopy(post: Post, uid: string, cookbookId: string) {
  const id = newRecipeId();
  const result = await saveRecipe(forkCopy(post, id, uid, cookbookId));
  setDoc(doc(db, 'posts', post.id, 'saves', uid), { createdAt: serverTimestamp() }).catch(console.error);
  return { id, result };
}

export function setLiked(postId: string, uid: string, liked: boolean): Promise<void> {
  const ref = doc(db, 'posts', postId, 'likes', uid);
  return liked ? setDoc(ref, { createdAt: serverTimestamp() }) : deleteDoc(ref);
}

// Each post in a batch costs a rules lookup of its recipe, and a batch may make 20 lookups.
const POSTS_PER_BATCH = 10;

async function writeProfile(uid: string, draft: ProfileDraft, isNew: boolean): Promise<void> {
  const ref = doc(db, 'profiles', uid);
  const posts = isNew ? [] : (await getDocs(query(collection(db, 'posts'), where('authorId', '==', uid)))).docs;
  for (let i = 0; i === 0 || i < posts.length; i += POSTS_PER_BATCH) {
    const batch = writeBatch(db);
    if (i === 0 && isNew) batch.set(ref, { ...draft, createdAt: serverTimestamp() });
    else if (i === 0) batch.update(ref, { displayName: draft.displayName, bio: draft.bio ?? deleteField(), photoUrl: draft.photoUrl ?? deleteField() });
    for (const post of posts.slice(i, i + POSTS_PER_BATCH)) {
      batch.update(post.ref, { authorName: draft.displayName, authorPhoto: draft.photoUrl ?? deleteField(), updatedAt: serverTimestamp() });
    }
    await batch.commit();
  }
}

/** Saves the public profile and puts the new name and picture on every recipe the cook has shared. */
export const saveProfile = (uid: string, draft: ProfileDraft, isNew: boolean) => commit(writeProfile(uid, draft, isNew));
