import { lazy, useEffect } from 'react';
import { navigate, useRoute } from '@/hooks/useRoute';
import { isInstalled } from '@/services/install';
import { startPage } from '@/services/prefs';

const App = lazy(() => import('./App'));
const Landing = lazy(() => import('@/pages/Landing'));

/**
 * The landing page at the bare address, the app everywhere else. Each has its own address on purpose, so Back, reopening
 * a tab and the logo all do what they say. The landing page loads without Firebase: looking never makes a guest account.
 */
export default function Root() {
  const { name, url } = useRoute();
  // Links from before the cookbook moved to /recipes ("/?cookbook=…"), and the installed app, which has no landing page.
  const moved = /^\/\?(?:cookbook|newbook)\b/.test(url) ? `/recipes${url.slice(1)}` : url === '/' && isInstalled() ? startPage() : null;
  useEffect(() => {
    if (moved) navigate(moved, { replace: true });
  }, [moved]);

  if (moved) return null;
  return name === 'welcome' ? <Landing /> : <App />;
}
