import { collection, doc, getCountFromServer, getDocs, limit, onSnapshot, orderBy, query, startAfter, where, type DocumentSnapshot, type QueryDocumentSnapshot } from 'firebase/firestore';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useRecipe } from '@/hooks/useCookbook';
import { postAsRecipe, WORLD_OPEN } from '@/lib/world';
import { postSchema } from '@/schemas/recipe';
import { db } from '@/services/firebase';
import type { Post, Recipe } from '@/types/recipe';

export const PAGE_SIZE = 10; // Firestore reads per page; Spark allows 50k a day

/**
 * Posts are written by strangers and the rules can't look inside `blocks`, so each one is validated
 * before it is shown. null = malformed: skipped.
 */
function readPost(d: DocumentSnapshot): Post | null {
  const parsed = postSchema.safeParse({ ...d.data({ serverTimestamps: 'estimate' }), id: d.id });
  return parsed.success ? parsed.data : null;
}

interface Feed {
  posts: Post[];
  /** Pages fetched so far. Not posts.length / 10: malformed posts are skipped. */
  pages: number;
  cursor: QueryDocumentSnapshot | null;
  status: 'loading' | 'ready' | 'error';
  done: boolean;
  /** Came from this device's copy (offline), so it may be old or incomplete. */
  cached: boolean;
}
const START: Feed = { posts: [], pages: 0, cursor: null, status: 'loading', done: false, cached: false };

// Back returns to the same place in the feed: the loaded pages stay in memory, and the history entry
// remembers which post was opened. A fresh visit has no such entry, so it starts at the newest post.
const kept = new Map<string, Feed>();
const openedPost = () => (history.state as { feedAt?: string } | null)?.feedAt;
export const rememberPost = (id: string) => history.replaceState({ feedAt: id }, '');
export const postAnchor = (id: string) => `post-${id}`;

/** Newest public posts, one page at a time; `authorId` limits it to one cook. Key the component by authorId. */
export function useFeed(authorId?: string) {
  const key = authorId ?? '';
  const [feed, setFeed] = useState<Feed>(() => (openedPost() && kept.get(key)) || START);
  const busy = useRef(false);

  const load = useCallback(async (from: Feed) => {
    if (busy.current) return;
    busy.current = true;
    setFeed({ ...from, status: 'loading' });
    let next: Feed;
    try {
      const snap = await getDocs(
        query(
          collection(db, 'posts'),
          ...(authorId ? [where('authorId', '==', authorId)] : []),
          where('hidden', '==', false),
          orderBy('publishedAt', 'desc'),
          ...(from.cursor ? [startAfter(from.cursor)] : []),
          limit(PAGE_SIZE),
        ),
      );
      next = {
        posts: [...from.posts, ...snap.docs.flatMap((d) => readPost(d) ?? [])],
        pages: from.pages + 1,
        cursor: snap.docs.at(-1) ?? from.cursor,
        status: 'ready',
        done: snap.size < PAGE_SIZE,
        cached: from.cached || snap.metadata.fromCache,
      };
      kept.set(key, next);
    } catch {
      next = { ...from, status: 'error' };
    }
    busy.current = false;
    setFeed(next);
  }, [authorId, key]);

  useEffect(() => {
    if (feed.pages === 0) void load(START);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- first visit only
  }, [load]);

  useLayoutEffect(() => {
    const id = openedPost();
    if (id) document.getElementById(postAnchor(id))?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, []);

  return { ...feed, more: () => void load(feed), refresh: () => void load(START) };
}

type PostState = { status: 'loading' | 'missing'; post: null } | { status: 'ready'; post: Post };

/** One public post, live. Hidden, withdrawn, malformed and never-existed all look the same. '' = none. */
export function usePost(id: string): PostState {
  const [state, setState] = useState<{ id: string } & PostState>({ id: '', status: 'missing', post: null });
  useEffect(() => {
    if (!id) return;
    const missing = () => setState({ id, status: 'missing', post: null });
    return onSnapshot(
      doc(db, 'posts', id),
      (d) => {
        const post = d.exists() ? readPost(d) : null;
        if (post) setState({ id, status: 'ready', post });
        else missing();
      },
      missing,
    );
  }, [id]);
  if (!id) return { status: 'missing', post: null };
  return state.id === id ? state : { status: 'loading', post: null };
}

/**
 * Whether this cook likes a post, and how many like and saved it (null until known, e.g. offline).
 * The counts are read once per visit; the cook's own like is added live, so the number follows the heart.
 */
export function usePostCounts(postId: string, uid: string): { liked: boolean; likes: number | null; saves: number | null } {
  const [liked, setLiked] = useState(false);
  const [othersLike, setOthersLike] = useState<number | null>(null);
  const [saves, setSaves] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    const likesOf = collection(db, 'posts', postId, 'likes');
    const count = (path: typeof likesOf, set: (n: number) => void) =>
      getCountFromServer(path).then((s) => live && set(s.data().count), () => {}); // no number is fine
    let counted = false;
    const unsubscribe = onSnapshot(doc(likesOf, uid), (d) => {
      setLiked(d.exists());
      if (counted) return;
      counted = true;
      const mine = d.exists() ? 1 : 0;
      void count(likesOf, (n) => setOthersLike(Math.max(0, n - mine)));
    }, () => {});
    void count(collection(db, 'posts', postId, 'saves'), setSaves);
    return () => {
      live = false;
      unsubscribe();
    };
  }, [postId, uid]);

  return { liked, likes: othersLike === null ? null : othersLike + (liked ? 1 : 0), saves };
}

/** What Cooking Mode can cook: the cook's own recipe, or else somebody's shared one. */
export function useCookable(id: string): { recipe: Recipe | null; status: 'loading' | 'ready' | 'missing'; shared: boolean } {
  const own = useRecipe(id);
  const { post, status } = usePost(WORLD_OPEN && own.status === 'missing' ? id : '');
  if (own.status !== 'missing') return { ...own, shared: false };
  return { recipe: post && postAsRecipe(post), status, shared: true };
}
