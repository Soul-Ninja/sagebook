import { lazy, useEffect, useState } from 'react';
import { useLocal } from '@/hooks/useLocal';
import { useRoute } from '@/hooks/useRoute';
import { KEYS, writeLocal } from '@/services/device';
import { isInstalled } from '@/services/install';

const App = lazy(() => import('./App'));
const Landing = lazy(() => import('@/pages/Landing'));

/** Someone who used Sagebook here before the landing page existed: Firebase has kept their account on this device. */
const cookedHere = async () => (await indexedDB.databases?.().catch(() => []))?.some((d) => d.name === 'firebaseLocalStorageDb') ?? false;

/**
 * The bare address shows the landing page to a first visitor and the cookbook to everyone else; /welcome always shows
 * the landing page. It loads without Firebase, so nobody gets a guest account by only looking.
 */
export default function Root() {
  const { name, url } = useRoute();
  const [started] = useLocal(KEYS.started, false);
  const [known, setKnown] = useState<boolean | null>(() => isInstalled() || null); // null = still looking
  useEffect(() => void cookedHere().then((was) => setKnown((k) => k ?? was)), []);

  const inApp = name !== 'welcome' && (url !== '/' || started || known === true);
  useEffect(() => {
    if (inApp && !started) writeLocal(KEYS.started, true);
  }, [inApp, started]);

  if (inApp) return <App />;
  return name === 'welcome' || known === false ? <Landing /> : null;
}
