import { collection, doc, onSnapshot, query, where, type DocumentSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '@/services/firebase';
import type { Recipe } from '@/types/recipe';

export type LoadStatus = 'loading' | 'ready' | 'error';

// Pending server timestamps read as an estimate, so a just-saved recipe sorts as "now", not null.
const toRecipe = (d: DocumentSnapshot) => ({ ...d.data({ serverTimestamps: 'estimate' }), id: d.id }) as Recipe;

/**
 * Every recipe the user authored, live and cache-first (works offline), tombstones included:
 * Home filters them out, Deleted recipes shows only them. Query is rules-provable (authorId == uid).
 */
export function useRecipes(uid: string): { recipes: Recipe[]; status: LoadStatus; retry: () => void } {
  const [state, setState] = useState<{ recipes: Recipe[]; status: LoadStatus }>({ recipes: [], status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'recipes'), where('authorId', '==', uid)),
        (snap) => setState({ recipes: snap.docs.map(toRecipe), status: 'ready' }),
        () => setState((s) => ({ ...s, status: 'error' })), // keep cached recipes visible
      ),
    [uid, attempt],
  );

  return { ...state, retry: () => setAttempt((n) => n + 1) };
}

/** One recipe, live. Missing and not-yours look the same (no existence leak). */
export function useRecipe(id: string): { recipe: Recipe | null; status: 'loading' | 'ready' | 'missing' } {
  const [state, setState] = useState<{ recipe: Recipe | null; status: 'loading' | 'ready' | 'missing' }>({
    recipe: null,
    status: 'loading',
  });

  useEffect(() => {
    if (!id) return setState({ recipe: null, status: 'missing' }); // e.g. /new has no recipe yet
    setState({ recipe: null, status: 'loading' });
    return onSnapshot(
      doc(db, 'recipes', id),
      (d) => setState(d.exists() ? { recipe: toRecipe(d), status: 'ready' } : { recipe: null, status: 'missing' }),
      () => setState({ recipe: null, status: 'missing' }),
    );
  }, [id]);

  return state;
}
