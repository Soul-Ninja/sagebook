// Device-local JSON state (localStorage): scaler view, cooking progress, editor drafts, snoozes.
// Never synced: these are per-device by design (docs/UI-PLAN.md §3–5).

const listeners = new Map<string, Set<() => void>>();

export function parseLocal<T>(raw: string | null, fallback: T): T {
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback; // corrupt value must not break the screen
  }
}

export const readLocal = <T>(key: string, fallback: T): T => parseLocal(localStorage.getItem(key), fallback);

/** undefined removes the key. */
export function writeLocal(key: string, value: unknown): void {
  if (value === undefined) localStorage.removeItem(key);
  else localStorage.setItem(key, JSON.stringify(value));
  listeners.get(key)?.forEach((l) => l());
}

/** Keys starting with `prefix`, e.g. every cooking session on this device. */
export function localKeys(prefix: string): string[] {
  return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!).filter((k) => k.startsWith(prefix));
}

/** Same-tab writes via writeLocal, other tabs via the storage event. */
export function subscribeLocal(key: string, listener: () => void): () => void {
  const set = listeners.get(key) ?? new Set();
  set.add(listener);
  listeners.set(key, set);
  const onStorage = (e: StorageEvent) => e.key === key && listener();
  addEventListener('storage', onStorage);
  return () => {
    set.delete(listener);
    removeEventListener('storage', onStorage);
  };
}

export const KEYS = {
  prefs: 'sagebook.prefs', // theme, text size, sounds (services/prefs.ts); index.html reads it too
  view: (recipeId: string) => `sagebook.view.${recipeId}`, // servings + taste on the scaler
  cook: (recipeId: string) => `sagebook.cook.${recipeId}`, // cooking progress
  cookPrefix: 'sagebook.cook.',
  draft: (recipeId: string | 'new') => `sagebook.draft.${recipeId}`, // unsaved editor state
  foods: 'sagebook.foods', // foods last asked about, for the Sage's suggestions (hooks/useSageChat.ts)
  member: 'sagebook.member', // signed in on this device, so the landing page doesn't offer it
  move: 'sagebook.move', // a guest's recipes on their way into another account (services/account.ts)
  signedOut: 'sagebook.signedOut', // set by signing out, until the new guest is there
  replies: (uid: string) => `sagebook.replies.${uid}`, // new replies to the cook's shared recipes (hooks/useNewReplies.ts)
  claimSnoozedUntil: 'sagebook.claimSnoozedUntil',
  alertsAsked: 'sagebook.alertsAsked',
  alertsPromptPending: 'sagebook.alertsPromptPending', // the first timer started: show the alerts prompt
  wakeNoticeDismissed: 'sagebook.wakeNoticeDismissed', // Cooking Mode's "screen may turn off" notice
};
