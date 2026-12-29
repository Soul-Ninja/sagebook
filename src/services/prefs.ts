// How this device shows and cooks: theme, text size, sounds. Kept in localStorage, never synced.
import { KEYS, readLocal, subscribeLocal, writeLocal } from '@/services/device';

export type Theme = 'system' | 'light' | 'dark';

export interface Prefs {
  theme: Theme;
  largeText: boolean;
  /** Less movement, on top of the device's own reduced-motion setting. */
  calm: boolean;
  keepAwake: boolean; // Cooking Mode holds the screen on
  sound: boolean; // finished timers beep
  vibrate: boolean;
  /** Servings a recipe opens at the first time; 0 = as written. */
  servings: number;
  /** Diet, allergies, dislikes: sent with every question to the Sage. */
  aboutCook: string;
}

export const DEFAULTS: Prefs = { theme: 'system', largeText: false, calm: false, keepAwake: true, sound: true, vibrate: true, servings: 0, aboutCook: '' };
export const ABOUT_MAX = 300;

export const getPrefs = (): Prefs => ({ ...DEFAULTS, ...readLocal<Partial<Prefs>>(KEYS.prefs, {}) });
export const setPrefs = (patch: Partial<Prefs>) => writeLocal(KEYS.prefs, { ...readLocal<Partial<Prefs>>(KEYS.prefs, {}), ...patch });

const deviceDark = () => matchMedia('(prefers-color-scheme: dark)');
export const isDark = (theme: Theme = getPrefs().theme) => (theme === 'system' ? deviceDark().matches : theme === 'dark');

/** Puts the look on <html>. index.html does the same before first paint, so the page never flashes the wrong theme. */
function apply(): void {
  const p = getPrefs();
  const root = document.documentElement.dataset;
  root.theme = isDark(p.theme) ? 'dark' : 'light';
  root.text = p.largeText ? 'large' : '';
  root.motion = p.calm ? 'calm' : '';
}

/** Once, at start: follows changes from here, other tabs and the device's own dark mode. */
export function watchPrefs(): void {
  apply();
  subscribeLocal(KEYS.prefs, apply);
  deviceDark().addEventListener('change', apply);
}

/** Moving less was asked for, here or on the device. */
export const wantsCalm = () => getPrefs().calm || matchMedia('(prefers-reduced-motion: reduce)').matches;

// Drips across the wet edge: left side, width and length, in % of the screen.
const DRIPS: [x: number, width: number, length: number][] = [[4, 5, 17], [13, 4, 8], [21, 6, 26], [31, 4, 12], [39, 5, 20], [49, 7, 32], [60, 4, 10], [67, 6, 23], [77, 4, 14], [84, 6, 28], [94, 4, 11]];

/** The painted area when its flat edge is at `edge` % of the height. The same number of points every time, so it can animate. */
export function paintShape(edge: number, ratio: number): string {
  const at = (x: number, y: number) => `${x.toFixed(2)}% ${y.toFixed(2)}%`;
  const points = DRIPS.flatMap(([x, w, len]) => {
    const r = w / 2;
    const round = [0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180].map((deg) => {
      const a = (deg * Math.PI) / 180;
      return at(x + r - r * Math.cos(a), edge + len + r * ratio * Math.sin(a));
    });
    return [at(x, edge), ...round, at(x + w, edge)];
  });
  return `polygon(${[at(0, -60), at(0, edge), ...points, at(100, edge), at(100, -60)].join(', ')})`;
}

/** Changes the theme by letting the new one run down over the old one. Without support, or when calm, it just changes. */
export function paintTheme(theme: Theme): void {
  if (isDark(theme) === isDark() || wantsCalm() || !document.startViewTransition) return setPrefs({ theme });
  const change = document.startViewTransition(() => setPrefs({ theme }));
  const ratio = innerWidth / innerHeight;
  change.ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [paintShape(-32 - 4 * ratio, ratio), paintShape(101, ratio)] },
        { duration: 750, easing: 'cubic-bezier(0.55, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    })
    .catch(() => {}); // a skipped transition (hidden tab, second tap) has still changed the theme
}
