// A new version takes over as soon as it is downloaded (vite.config.ts, 'autoUpdate'), and the page follows at a moment
// when nothing can be lost. Before this, an old version stayed until every Sagebook tab was closed.
import { matchRoute, type RouteName } from '@/hooks/useRoute';

/** Screens with work on them that only this page remembers: the Sage's talk, a form, a cooking session. */
const AT_WORK: RouteName[] = ['new', 'edit', 'share', 'cookSession', 'signin'];
export const mayReload = (path: string, typing: boolean): boolean => !typing && !AT_WORK.includes(matchRoute(path).name);

const HOUR = 3_600_000;
const isTyping = () => document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;

export function watchUpdates(): void {
  // Files of the old version are gone once the new one is out: a page that still needs one starts again, once.
  addEventListener('vite:preloadError', (e) => {
    if (Date.now() - Number(sessionStorage.getItem('sagebook.reloaded')) < 10_000) return;
    sessionStorage.setItem('sagebook.reloaded', String(Date.now()));
    e.preventDefault();
    location.reload();
  });
  const sw = navigator.serviceWorker;
  if (!sw) return;

  let updating = Boolean(sw.controller); // the very first one is no update
  let stale = false;
  const reload = () => {
    if (stale && mayReload(location.pathname, isTyping())) location.reload();
  };
  sw.addEventListener('controllerchange', () => {
    stale = updating;
    updating = true;
    reload();
  });
  addEventListener('popstate', reload); // leaving the busy screen

  // An installed app can stay open for days without ever loading a page, which is when browsers look for updates.
  let looked = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    reload();
    if (Date.now() - looked < HOUR) return;
    looked = Date.now();
    void sw.getRegistration().then((r) => r?.update()).catch(() => {}); // offline
  });
}
