import { useEffect, useState, useSyncExternalStore } from 'react';
import { byUrgency, getTimers, isFinished, subscribe, type Timer } from '@/services/timers';

/** All timers, most urgent first, plus a clock that ticks every second while any exist. */
export function useTimers(): { timers: Timer[]; now: number; running: number; finished: number } {
  const stored = useSyncExternalStore(subscribe, getTimers);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!stored.length) return;
    setNow(Date.now()); // catch up immediately, e.g. after the app was in the background
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [stored.length]);

  const timers = byUrgency(stored, now);
  const finished = timers.filter((t) => isFinished(t, now)).length;
  return { timers, now, running: timers.length - finished, finished };
}
