import { collection, getDocs, limit, orderBy, query, Timestamp, where } from 'firebase/firestore';
import { useEffect, useRef } from 'react';
import type { User } from 'firebase/auth';
import { useRecipes } from '@/hooks/useCookbook';
import { useLocal } from '@/hooks/useLocal';
import { liveRecipes } from '@/lib/home';
import { WORLD_OPEN } from '@/lib/world';
import { isMember } from '@/services/account';
import { KEYS, readLocal, writeLocal } from '@/services/device';
import { db } from '@/services/firebase';

/** What this device knows about replies to the cook's shared recipes. Times are in seconds. */
export interface ReplyNews {
  /** Replies from before this device started counting aren't news. */
  since: number;
  /** Recipe id → the newest reply already looked at. */
  seen: Record<string, number>;
  fresh: { id: string; count: number }[];
}
const NONE: ReplyNews = { since: 0, seen: {}, fresh: [] };

// shortcut: 30 recipes, 20 replies each, one read per quiet recipe; kept per device. Move it to a document once cooks share more.
const RECIPES = 30;
const REPLIES = 20;
const EVERY_MS = 5 * 60_000;

/** The news without what was just looked at. */
export const afterSeeing = (news: ReplyNews, id: string, newest: number): ReplyNews => ({
  ...news,
  seen: { ...news.seen, [id]: Math.max(news.seen[id] ?? 0, newest) },
  fresh: news.fresh.filter((f) => f.id !== id),
});

/** The cook has their own recipe's replies on screen. */
export function markRepliesSeen(uid: string, id: string, newest: number): void {
  const news = readLocal<ReplyNews>(KEYS.replies(uid), NONE);
  if (news.fresh.some((f) => f.id === id) || newest > (news.seen[id] ?? 0)) writeLocal(KEYS.replies(uid), afterSeeing(news, id, newest));
}

/** Recipes with replies the cook hasn't looked at, as last counted. */
export const useReplyNews = (uid: string) => useLocal<ReplyNews>(KEYS.replies(uid), NONE)[0].fresh;

/** Counts them: when Sagebook opens, when a recipe is shared, and when the cook comes back to the tab. Use once, in the shell. */
export function useCountReplies(user: User): void {
  const { recipes } = useRecipes(user.uid);
  const shared = WORLD_OPEN && isMember(user) ? liveRecipes(recipes).filter((r) => r.published).slice(0, RECIPES).map((r) => r.id) : [];
  const key = shared.toSorted().join();
  const last = useRef(0);

  useEffect(() => {
    if (!key) return;
    const at = KEYS.replies(user.uid);
    const count = async () => {
      last.current = Date.now();
      if (!readLocal(at, NONE).since) writeLocal(at, { ...NONE, since: Date.now() / 1000 });
      const asked = readLocal(at, NONE);
      const fresh = await Promise.all(key.split(',').map(async (id) => {
        const from = Math.max(asked.since, asked.seen[id] ?? 0);
        const snap = await getDocs(query(collection(db, 'posts', id, 'replies'), where('createdAt', '>', Timestamp.fromMillis(Math.ceil(from * 1000))), orderBy('createdAt', 'desc'), limit(REPLIES)));
        if (snap.metadata.fromCache) throw new Error('offline'); // the device's copy can't say that there is nothing new
        return { id, from, count: snap.docs.filter((d) => d.get('authorId') !== user.uid).length };
      }));
      const now = readLocal(at, NONE); // a recipe may have been opened meanwhile
      writeLocal(at, { ...now, fresh: fresh.filter((f) => f.count && (now.seen[f.id] ?? 0) <= f.from).map(({ id, count: n }) => ({ id, count: n })) });
    };
    const run = () => void count().catch(() => {}); // the number is a courtesy: the last one stays
    const onReturn = () => document.visibilityState === 'visible' && Date.now() - last.current > EVERY_MS && run();
    run();
    document.addEventListener('visibilitychange', onReturn);
    return () => document.removeEventListener('visibilitychange', onReturn);
  }, [key, user.uid]);
}
