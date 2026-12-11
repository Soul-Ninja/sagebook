import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '@/services/firebase';
import type { Cookbook } from '@/types/recipe';

/**
 * The user's own cookbooks, live (cache first, so this works offline), sorted by title.
 * shortcut: owned cookbooks only; add the collaboratorIds array-contains query with Phase 3 sharing.
 */
export function useCookbooks(uid: string): { cookbooks: Cookbook[]; loaded: boolean; error: boolean } {
  const [state, setState] = useState({ cookbooks: [] as Cookbook[], loaded: false, error: false });

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'cookbooks'), where('ownerId', '==', uid)),
        (snap) =>
          setState({
            cookbooks: snap.docs
              .map((d) => ({ ...d.data(), id: d.id }) as Cookbook)
              .sort((a, b) => a.title.localeCompare(b.title)),
            loaded: true,
            error: false,
          }),
        () => setState((s) => ({ ...s, error: true })),
      ),
    [uid],
  );

  return state;
}
