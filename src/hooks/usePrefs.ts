import { useLocal } from '@/hooks/useLocal';
import { KEYS } from '@/services/device';
import { DEFAULTS, setPrefs, type Prefs } from '@/services/prefs';

/** This device's settings, live. */
export function usePrefs(): [Prefs, (patch: Partial<Prefs>) => void] {
  const [stored] = useLocal<Partial<Prefs>>(KEYS.prefs, {});
  return [{ ...DEFAULTS, ...stored }, setPrefs];
}
