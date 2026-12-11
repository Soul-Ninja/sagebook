import { useEffect, useState } from 'react';

export type WakeLockStatus = 'pending' | 'on' | 'unsupported' | 'denied';

/**
 * Keeps the screen on while `active` (Cooking Mode). The browser drops the lock whenever the page is
 * hidden, so it is re-requested each time the page becomes visible again.
 * 'unsupported' / 'denied' (older iOS, Low Power Mode) → the caller shows the guidance banner.
 */
export function useWakeLock(active = true): WakeLockStatus {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [status, setStatus] = useState<WakeLockStatus>(supported ? 'pending' : 'unsupported');

  useEffect(() => {
    if (!active || !supported) return;
    let lock: WakeLockSentinel | null = null;
    let live = true;

    const acquire = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (!live) return void next.release();
        lock = next;
        setStatus('on');
        next.addEventListener('release', () => live && document.visibilityState === 'visible' && setStatus('pending'));
      } catch {
        if (live) setStatus('denied');
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', acquire);
      void lock?.release();
    };
  }, [active, supported]);

  return status;
}
