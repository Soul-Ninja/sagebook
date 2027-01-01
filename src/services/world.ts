// Kitchen World writes: the public cook profile and publishing a recipe. Un-publishing lives in
// recipes.ts, because deleting a recipe does it too.
import { collection, deleteDoc, deleteField, doc, getDoc, getDocFromServer, getDocs, query, serverTimestamp, setDoc, where, writeBatch } from 'firebase/firestore';
import { forkCopy, nextPublish, postSnapshot } from '@/lib/world';
import { db } from '@/services/firebase';
import { commit, newRecipeId, saveRecipe, type CommitResult } from '@/services/recipes';
import { REPLIES_EACH, type Post, type Profile, type ProfileDraft, type PublishLimit, type Recipe, type ReportReason } from '@/types/recipe';

/**
 * Publishes the recipe exactly as saved, under the cook's profile. 'limit' = none left today; 'blocked' = a
 * moderator stopped this recipe or cook. Throws on anything else, e.g. the recipe changed meanwhile.
 */
export async function publishRecipe(recipe: Recipe, profile: Profile): Promise<CommitResult | 'limit' | 'blocked'> {
  const limitRef = doc(db, 'limits', recipe.authorId);
  const last = (await getDocFromServer(limitRef)).data() as PublishLimit | undefined;
  const slot = nextPublish(last, Date.now());
  if (!slot) return 'limit';
  const batch = writeBatch(db);
  batch.set(limitRef, { postId: recipe.id, at: serverTimestamp(), since: slot.newWindow ? serverTimestamp() : last!.since, count: slot.count });
  batch.update(doc(db, 'recipes', recipe.id), { published: true, updatedAt: serverTimestamp() });
  batch.set(doc(db, 'posts', recipe.id), {
    ...postSnapshot(recipe),
    authorName: profile.displayName,
    authorPhoto: profile.photoUrl,
    publishedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    hidden: false,
  });
  try {
    return await commit(batch.commit());
  } catch (e) {
    const blocks = await Promise.all([recipe.id, recipe.authorId].map((id) => getDoc(doc(db, 'blocked', id))));
    if (blocks.some((b) => b.exists())) return 'blocked';
    throw e;
  }
}

/** One report per person per recipe: a second one replaces the first. */
export const sendReport = (postId: string, uid: string, reason: ReportReason, note: string, replyId?: string) =>
  commit(setDoc(doc(db, 'reports', [postId, ...(replyId ? [replyId] : []), uid].join('_')), { postId, ...(replyId && { replyId }), reporterId: uid, reason, note, createdAt: serverTimestamp() }));

/** Adds the cook's reply; false when they have used all of theirs on this recipe. The id carries its number, which is how the rules count. */
export async function addReply(postId: string, uid: string, text: string, to?: string): Promise<boolean> {
  const replies = collection(db, 'posts', postId, 'replies');
  const mine = new Set((await getDocs(query(replies, where('authorId', '==', uid)))).docs.map((d) => d.id));
  const id = Array.from({ length: REPLIES_EACH }, (_, n) => `${uid}_${n}`).find((i) => !mine.has(i));
  if (!id) return false;
  await setDoc(doc(replies, id), { authorId: uid, text, ...(to && { to }), createdAt: serverTimestamp() });
  return true;
}

export const deleteReply = (postId: string, replyId: string) => deleteDoc(doc(db, 'posts', postId, 'replies', replyId));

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
