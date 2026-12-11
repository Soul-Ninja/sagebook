import { useEffect, useState, useSyncExternalStore } from 'react';
import { useLocal } from '@/hooks/useLocal';
import { alertPermission, alertTimerFinished, requestAlertPermission, type AlertPermission } from '@/services/alerts';
import { KEYS } from '@/services/device';
import { byUrgency, getTimers, isFinished, markNotified, subscribe, type Timer } from '@/services/timers';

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

/**
 * Fires each finished timer's alert exactly once (beep, vibration, and a system notification when the
 * app is in the background). Use once, in the shell. The on-screen alert itself is the timer chip/tray.
 */
export function useTimerAlerts(): void {
  const { timers, now } = useTimers();
  useEffect(() => {
    for (const t of timers) {
      if (isFinished(t, now) && !t.notified) {
        markNotified(t.id);
        alertTimerFinished(t.label, t.id);
      }
    }
  }, [timers, now]);
}

/** Notification permission for timer alerts, asked once, in context, never on load (UI-PLAN §5). */
export function useAlertPermission(): {
  permission: AlertPermission;
  shouldAsk: boolean; // show the benefit-first prompt
  request: () => Promise<void>;
  notNow: () => void;
} {
  const [permission, setPermission] = useState(alertPermission);
  const [asked, setAsked] = useLocal(KEYS.alertsAsked, false);
  return {
    permission,
    shouldAsk: permission === 'default' && !asked,
    request: async () => {
      setAsked(true);
      setPermission(await requestAlertPermission());
    },
    notNow: () => setAsked(true),
  };
}
