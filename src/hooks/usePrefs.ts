import { useEffect, useState } from 'react';
import { useLocal } from '@/hooks/useLocal';
import { KEYS } from '@/services/device';
import { DEFAULTS, isDark, setPrefs, type Prefs } from '@/services/prefs';

/** This device's settings, live. */
export function usePrefs(): [Prefs, (patch: Partial<Prefs>) => void] {
  const [stored] = useLocal<Partial<Prefs>>(KEYS.prefs, {});
  return [{ ...DEFAULTS, ...stored }, setPrefs];
}

/** Whether the dark theme is showing now, however it was chosen. */
export function useDark(): boolean {
  const [{ theme }] = usePrefs();
  const [, deviceChanged] = useState(0);
  useEffect(() => {
    const device = matchMedia('(prefers-color-scheme: dark)');
    const on = () => deviceChanged((n) => n + 1);
    device.addEventListener('change', on);
    return () => device.removeEventListener('change', on);
  }, []);
  return isDark(theme);
}
