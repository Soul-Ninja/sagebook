import { lazy, useCallback, useEffect, useState } from 'react';
import { useRoute } from '@/hooks/useRoute';
import { isInstalled } from '@/services/install';

const App = lazy(() => import('./App'));
const Landing = lazy(() => import('@/pages/Landing'));

const INSIDE = 'sagebook.inside';

/**
 * The bare address opens on the landing page, for cooks with an account too; "Open Sagebook" goes in, and from then on
 * this tab stays in the app. The installed app has no landing page, and /welcome always shows it. It loads without
 * Firebase, so nobody gets a guest account by only looking.
 */
export default function Root() {
  const { name, url } = useRoute();
  const [inside, setInside] = useState(() => isInstalled() || Boolean(sessionStorage.getItem(INSIDE)));
  const enter = useCallback(() => setInside(true), []);

  const inApp = name !== 'welcome' && (url !== '/' || inside);
  useEffect(() => {
    if (!inApp) return;
    sessionStorage.setItem(INSIDE, '1');
    setInside(true); // came in by another page: its links home lead to the cookbook
  }, [inApp]);

  return inApp ? <App /> : <Landing onEnter={enter} />;
}
