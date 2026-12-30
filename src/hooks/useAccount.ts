import type { User } from 'firebase/auth';
import { useState } from 'react';
import { useLocal } from '@/hooks/useLocal';
import { KEYS } from '@/services/device';
import { downloadMyData, shouldNudgeClaim, signOutAndClear } from '@/services/firebase';

export function useDownloadData(user: User) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [offline, setOffline] = useState(false);
  return {
    state,
    offline, // made from this device's copy
    download: async () => {
      setState('busy');
      setOffline(!navigator.onLine);
      try {
        await downloadMyData(user);
        setState('done');
      } catch {
        setState('error');
      }
    },
  };
}

export function useSignOut() {
  const [state, setState] = useState<'idle' | 'busy' | 'unsynced' | 'error'>('idle');
  return {
    state,
    signOut: async () => {
      setState('busy');
      try {
        // On success the page reloads into a new guest session.
        if ((await signOutAndClear()) === 'unsynced') setState('unsynced');
      } catch {
        setState('error');
      }
    },
  };
}

const WEEK_MS = 7 * 86_400_000;

/** The ~20-day "make an account" card on Home; "Not now" hides it for 7 days. */
export function useClaimNudge(user: User) {
  const [snoozedUntil, setSnoozedUntil] = useLocal(KEYS.claimSnoozedUntil, 0);
  return {
    show: shouldNudgeClaim(user) && Date.now() > snoozedUntil,
    snooze: () => setSnoozedUntil(Date.now() + WEEK_MS),
  };
}
