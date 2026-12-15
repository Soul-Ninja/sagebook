// Device-local cooking timers. Stored as timestamps, so reloads, app switches and sleep can't drift them;
// the remaining time is always computed from the clock.

export interface Timer {
  id: string;
  recipeId: string;
  label: string;
  endsAt: number | null; // ms epoch while running; null while paused
  remainingMs: number; // frozen remaining time while paused
  notified?: boolean; // the finish alert fired (persisted, so a reload doesn't alert again)
  totalMs?: number; // full length, for the Sage dial; absent on timers started before it existed
}

const KEY = 'sagebook.timers';
const listeners = new Set<() => void>();
let cache: Timer[] | null = null;

export function remainingMs(t: Timer, now: number): number {
  return t.endsAt === null ? t.remainingMs : t.endsAt - now;
}

/** Share of the timer used up, 0–1; null when the full length isn't known. */
export function elapsedFraction(t: Timer, now: number): number | null {
  if (!t.totalMs) return null;
  return Math.min(1, Math.max(0, 1 - remainingMs(t, now) / t.totalMs));
}

export function isFinished(t: Timer, now: number): boolean {
  return remainingMs(t, now) <= 0;
}

/** "4:05", "1:02:00"; after the end, how long ago it finished. */
export function formatCountdown(ms: number): string {
  if (ms <= 0) {
    const ago = Math.floor(-ms / 60_000);
    return ago < 1 ? 'done' : `done ${ago} min ago`;
  }
  const total = Math.ceil(ms / 1000);
  const [h, m, s] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Finished first (they need attention), then soonest to finish. */
export function byUrgency(timers: Timer[], now: number): Timer[] {
  return [...timers].sort((a, b) => remainingMs(a, now) - remainingMs(b, now));
}

export function getTimers(): Timer[] {
  if (cache) return cache;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    cache = Array.isArray(parsed) ? (parsed as Timer[]) : [];
  } catch {
    cache = []; // corrupt storage must not break the app
  }
  return cache;
}

function save(timers: Timer[]): void {
  cache = timers;
  localStorage.setItem(KEY, JSON.stringify(timers));
  listeners.forEach((l) => l());
}

/** For useSyncExternalStore; also follows changes made in other tabs. */
export function subscribe(listener: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = null;
    listener();
  };
  listeners.add(listener);
  addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    removeEventListener('storage', onStorage);
  };
}

export function startTimer(recipeId: string, label: string, seconds: number, now = Date.now()): Timer {
  const timer: Timer = { id: crypto.randomUUID(), recipeId, label, endsAt: now + seconds * 1000, remainingMs: 0, totalMs: seconds * 1000 };
  save([...getTimers(), timer]);
  return timer;
}

function update(id: string, change: (t: Timer) => Timer): void {
  save(getTimers().map((t) => (t.id === id ? change(t) : t)));
}

export function pauseTimer(id: string, now = Date.now()): void {
  update(id, (t) => (t.endsAt === null ? t : { ...t, endsAt: null, remainingMs: Math.max(0, t.endsAt - now) }));
}

export function resumeTimer(id: string, now = Date.now()): void {
  update(id, (t) => (t.endsAt !== null ? t : { ...t, endsAt: now + t.remainingMs, remainingMs: 0 }));
}

/** +1 min etc. Extending a finished timer restarts it from now. */
export function extendTimer(id: string, ms: number, now = Date.now()): void {
  update(id, (t) => {
    const next = t.endsAt === null ? { ...t, remainingMs: t.remainingMs + ms } : { ...t, endsAt: Math.max(t.endsAt, now) + ms };
    const left = remainingMs(next, now);
    return { ...next, notified: false, ...(t.totalMs !== undefined && { totalMs: Math.max(t.totalMs, left) }) }; // it will finish again
  });
}

export function markNotified(id: string): void {
  update(id, (t) => ({ ...t, notified: true }));
}

/** Stop a running timer or dismiss a finished one. */
export function removeTimer(id: string): void {
  save(getTimers().filter((t) => t.id !== id));
}
