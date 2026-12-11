import { FirebaseError } from 'firebase/app';
import type { User } from 'firebase/auth';
import { useState } from 'react';
import { useLocal } from '@/hooks/useLocal';
import { KEYS } from '@/services/device';
import { downloadMyData, shouldNudgeClaim, signInWithGoogle, signOutAndClear } from '@/services/firebase';

export type ClaimState = 'idle' | 'busy' | 'blocked' | 'in-use' | 'done' | 'error';

/** "Continue with Google" for a guest (docs/UI-PLAN.md §6 claim flow states). */
export function useClaimAccount() {
  const [state, setState] = useState<ClaimState>('idle');
  return {
    state,
    claim: async () => {
      setState('busy');
      try {
        await signInWithGoogle();
        setState('done');
      } catch (e) {
        const code = e instanceof FirebaseError ? e.code : '';
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') setState('idle');
        else if (code === 'auth/popup-blocked') setState('blocked');
        // Google account already has its own Sagebook data and this guest has recipes: never switch
        // silently (merge is Phase 3), the guest's recipes stay here.
        else if (code === 'auth/credential-already-in-use') setState('in-use');
        else setState('error');
      }
    },
  };
}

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

/** The ~20-day "claim your account" card on Home; "Not now" hides it for 7 days. */
export function useClaimNudge(user: User) {
  const [snoozedUntil, setSnoozedUntil] = useLocal(KEYS.claimSnoozedUntil, 0);
  return {
    show: shouldNudgeClaim(user) && Date.now() > snoozedUntil,
    snooze: () => setSnoozedUntil(Date.now() + WEEK_MS),
  };
}
