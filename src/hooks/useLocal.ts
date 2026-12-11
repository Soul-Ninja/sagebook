import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { parseLocal, readLocal, subscribeLocal, writeLocal } from '@/services/device';

/** useState backed by localStorage (JSON), shared across components and tabs. `undefined` clears it. */
export function useLocal<T>(key: string, fallback: T): [T, (next: T | undefined | ((prev: T) => T | undefined)) => void] {
  const raw = useSyncExternalStore(
    useCallback((cb: () => void) => subscribeLocal(key, cb), [key]),
    () => localStorage.getItem(key),
  );
  const value = useMemo(() => parseLocal(raw, fallback), [raw]); // fallback is a default, not an input
  const set = useCallback(
    (next: T | undefined | ((prev: T) => T | undefined)) =>
      writeLocal(key, typeof next === 'function' ? (next as (p: T) => T | undefined)(readLocal(key, fallback)) : next),
    [key],
  );
  return [value, set];
}
