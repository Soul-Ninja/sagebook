import { useEffect, useState } from 'react';
import type { LibraryRecipe, Page } from '@/lib/library';
import { loadedLibrary, loadLibrary, loadLibraryRecipe } from '@/services/library';
import type { Recipe } from '@/types/recipe';

export type Loading = 'loading' | 'ready' | 'error';

/** The recipe library, for browsing. */
export function useLibrary(): { library: LibraryRecipe[]; status: Loading; retry: () => void } {
  const [state, setState] = useState<{ library: LibraryRecipe[]; status: Loading }>(() => ({ library: loadedLibrary() ?? [], status: loadedLibrary() ? 'ready' : 'loading' }));
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loadLibrary().then(
      (library) => live && setState({ library, status: 'ready' }),
      () => live && setState({ library: [], status: 'error' }),
    );
    return () => void (live = false);
  }, [attempt]);
  return { ...state, retry: () => { setState({ library: [], status: 'loading' }); setAttempt((n) => n + 1); } };
}

/** One library recipe with its method; '' = none wanted. */
export function useLibraryRecipe(id: string): { recipe: Recipe | null; photo?: Page['photo']; status: Loading | 'missing'; retry: () => void } {
  const [state, setState] = useState<{ recipe: Recipe | null; photo?: Page['photo']; status: Loading | 'missing' }>({ recipe: null, status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!id) return;
    let live = true;
    loadLibraryRecipe(id).then(
      (r) => live && setState(r ? { ...r, status: 'ready' } : { recipe: null, status: 'missing' }),
      () => live && setState({ recipe: null, status: 'error' }),
    );
    return () => void (live = false);
  }, [id, attempt]);
  return { ...state, retry: () => { setState({ recipe: null, status: 'loading' }); setAttempt((n) => n + 1); } };
}
