import { onIdTokenChanged, type User } from 'firebase/auth';
import { createContext, useContext, useEffect, useState } from 'react';
import { auth, ensureSignedIn, isLeftover } from '@/services/firebase';

export type AuthState =
  | { status: 'loading' }
  | { status: 'ready'; user: User }
  | { status: 'error'; offline: boolean }; // first-ever sign-in needs the network once

/** Signs in (anonymously on first visit) and follows account changes. Use once, in the shell. */
export function useAuthState(): AuthState & { retry: () => void } {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    ensureSignedIn().catch(() => live && setState({ status: 'error', offline: !navigator.onLine }));
    // Id-token changes also fire on linking a guest to Google, where the uid stays the same.
    const unsubscribe = onIdTokenChanged(auth, (user) => {
      if (live && user && !isLeftover(user)) setState({ status: 'ready', user });
    });
    return () => {
      live = false;
      unsubscribe();
    };
  }, [attempt]);

  return {
    ...state,
    retry: () => {
      setState({ status: 'loading' });
      setAttempt((n) => n + 1);
    },
  };
}

// The object is new after every token change, so pages notice when the same user gets a login or confirms an email.
const UserContext = createContext<{ user: User } | null>(null);
export const UserProvider = UserContext.Provider;

/** The signed-in user (guest or Google). Only valid inside the shell, which renders pages after sign-in. */
export function useUser(): User {
  const signedIn = useContext(UserContext);
  if (!signedIn) throw new Error('useUser() outside the signed-in app shell');
  return signedIn.user;
}
