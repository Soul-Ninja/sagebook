// Minimal History API router for the routes in docs/UI-PLAN.md §1.
// shortcut: no nested routes, loaders or transitions; swap for react-router if the redesign needs them.
import { useSyncExternalStore } from 'react';

export type RouteName = 'home' | 'discover' | 'deleted' | 'new' | 'recipe' | 'edit' | 'share' | 'cook' | 'cookSession' | 'settings' | 'starter' | 'world' | 'post' | 'cookProfile' | 'terms' | 'privacy' | 'signin' | 'welcome' | 'notFound';
export interface Route {
  name: RouteName;
  id?: string; // recipe id for recipe / edit / share / cookSession / starter / post; the cook's uid for cookProfile
  search: URLSearchParams;
}

const PATTERNS: [RouteName, RegExp][] = [
  ['home', /^\/recipes$/],
  ['discover', /^\/discover$/],
  ['deleted', /^\/deleted$/],
  ['new', /^\/new$/],
  ['recipe', /^\/r\/([^/]+)$/],
  ['edit', /^\/r\/([^/]+)\/edit$/],
  ['share', /^\/r\/([^/]+)\/share$/],
  ['cook', /^\/cook$/],
  ['cookSession', /^\/cook\/([^/]+)$/],
  ['settings', /^\/settings$/],
  ['signin', /^\/signin$/],
  ['welcome', /^\/(?:welcome)?$/], // the landing page (Root.tsx)
  ['starter', /^\/explore\/([^/]+)$/],
  ['terms', /^\/terms$/],
  ['privacy', /^\/privacy$/],
  ['world', /^\/world$/],
  ['post', /^\/world\/([^/]+)$/],
  ['cookProfile', /^\/u\/([^/]+)$/],
];

export function matchRoute(url: string): Route {
  const { pathname, searchParams } = new URL(url, 'http://x');
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname; // "/new/" → "/new"
  for (const [name, re] of PATTERNS) {
    const m = path.match(re);
    if (!m) continue;
    let id = m[1];
    try {
      id = id === undefined ? undefined : decodeURIComponent(id);
    } catch {
      return { name: 'notFound', search: searchParams }; // malformed %-escape
    }
    return { name, ...(id !== undefined && { id }), search: searchParams };
  }
  return { name: 'notFound', search: searchParams };
}

const subscribe = (onChange: () => void) => {
  addEventListener('popstate', onChange);
  return () => removeEventListener('popstate', onChange);
};
const currentUrl = () => location.pathname + location.search;

/** The current location; re-renders on navigate() and on Back/Forward. */
export function useRoute(): Route & { url: string } {
  const url = useSyncExternalStore(subscribe, currentUrl);
  return { ...matchRoute(url), url };
}

/** What makes it another page: everything but the library's search and filters, which change while the cook types. */
export const pageOf = (r: Route & { url: string }) => (r.name === 'discover' ? r.name : r.url);

/** Keeps the address in step with what is on the page, without moving the scroll or adding a Back step. */
export function replaceUrl(to: string): void {
  if (to === currentUrl()) return;
  history.replaceState(null, '', to);
  dispatchEvent(new PopStateEvent('popstate'));
}

export function navigate(to: string, { replace = false } = {}): void {
  if (to === currentUrl()) return;
  history[replace ? 'replaceState' : 'pushState'](null, '', to);
  dispatchEvent(new PopStateEvent('popstate'));
  const section = to.split('#')[1];
  const target = section ? document.getElementById(section) : null; // the new page has rendered by now
  if (target) target.scrollIntoView();
  else scrollTo(0, 0);
}
