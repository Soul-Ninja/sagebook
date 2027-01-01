// How this device shows and cooks: theme, text size, sounds. Kept in localStorage, never synced.
import type { RecipeOrder } from '@/lib/home';
import { KEYS, readLocal, subscribeLocal, writeLocal } from '@/services/device';

export type Theme = 'system' | 'light' | 'dark';

export interface Prefs {
  theme: Theme;
  largeText: boolean;
  /** Less movement, on top of the device's own reduced-motion setting. */
  calm: boolean;
  smallSidebar: boolean; // icons only (≥ 1024 px)
  keepAwake: boolean; // Cooking Mode holds the screen on
  sound: boolean; // finished timers beep
  vibrate: boolean;
  /** What a finished timer sounds like. */
  tone: 'beep' | 'bell' | 'ring';
  bigSteps: boolean; // Cooking Mode starts with larger text
  /** The page Sagebook opens on. */
  start: '/' | '/world' | '/new' | '/cook';
  order: RecipeOrder;
  starters: boolean; // the Sagebook kitchen's recipes under the cook's own
  /** Servings a recipe opens at the first time; 0 = as written. */
  servings: number;
  /** Diet, allergies, dislikes: sent with every question to the Sage. */
  aboutCook: string;
}

export const DEFAULTS: Prefs = { theme: 'system', largeText: false, calm: false, smallSidebar: false, keepAwake: true, sound: true, vibrate: true, tone: 'beep', bigSteps: false, start: '/', order: 'recent', starters: true, servings: 0, aboutCook: '' };
export const ABOUT_MAX = 300;

export const getPrefs = (): Prefs => ({ ...DEFAULTS, ...readLocal<Partial<Prefs>>(KEYS.prefs, {}) });
export const setPrefs = (patch: Partial<Prefs>) => writeLocal(KEYS.prefs, { ...readLocal<Partial<Prefs>>(KEYS.prefs, {}), ...patch });

/** Back to how Sagebook comes; what the cook wrote about themself stays. */
export const resetPrefs = () => writeLocal(KEYS.prefs, { aboutCook: getPrefs().aboutCook });

/** Opening the bare address goes to the page the cook chose; going Home later in the same tab doesn't. */
export function openStartPage(): void {
  const first = !sessionStorage.getItem('sagebook.opened');
  sessionStorage.setItem('sagebook.opened', '1');
  const { start } = getPrefs();
  if (first && start !== '/' && location.pathname === '/' && !location.search) history.replaceState(null, '', start);
}

const deviceDark = () => matchMedia('(prefers-color-scheme: dark)');
export const isDark = (theme: Theme = getPrefs().theme) => (theme === 'system' ? deviceDark().matches : theme === 'dark');

/** Puts the look on <html>. index.html does the same before first paint, so the page never flashes the wrong theme. */
function apply(): void {
  const p = getPrefs();
  const root = document.documentElement.dataset;
  root.theme = isDark(p.theme) ? 'dark' : 'light';
  root.text = p.largeText ? 'large' : '';
  root.motion = p.calm ? 'calm' : '';
  root.side = p.smallSidebar ? 'small' : '';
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

/** The dripping edge, left to right, when its flat part is at `edge` % of the height. Always the same number of points, so it can animate. */
function drippingEdge(edge: number, ratio: number): string[] {
  const at = (x: number, y: number) => `${x.toFixed(2)}% ${y.toFixed(2)}%`;
  const drips = DRIPS.flatMap(([x, w, len]) => {
    const r = w / 2;
    const round = [0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180].map((deg) => {
      const a = (deg * Math.PI) / 180;
      return at(x + r - r * Math.cos(a), edge + len + r * ratio * Math.sin(a));
    });
    return [at(x, edge), ...round, at(x + w, edge)];
  });
  return [at(0, edge), ...drips, at(100, edge)];
}

/** The painted area above the edge, or what is still unpainted below it. */
export const paintShape = (edge: number, ratio: number, side: 'above' | 'below' = 'above') => {
  const y = side === 'above' ? -60 : 220;
  return `polygon(${[`0% ${y}%`, ...drippingEdge(edge, ratio), `100% ${y}%`].join(', ')})`;
};

/** How far the yellow runs ahead of the new theme, in % of the height. */
const WAVE = 16;

/**
 * Changes the theme with a wave of yellow paint down the whole screen: the old look is wiped off below its front, the
 * new one follows behind it, and the yellow is the ground showing between them (::view-transition in index.css). The
 * wave is what crosses the parts that are black in both themes. Without support, or when calm, it just changes.
 */
export function paintTheme(theme: Theme): void {
  if (isDark(theme) === isDark() || wantsCalm() || !document.startViewTransition) return setPrefs({ theme });
  const change = document.startViewTransition(() => setPrefs({ theme }));
  const ratio = innerWidth / innerHeight;
  const from = -32 - 4 * ratio - WAVE;
  change.ready
    .then(() => {
      const run = (layer: 'old' | 'new', ahead: number, side: 'above' | 'below') =>
        document.documentElement.animate(
          { clipPath: [paintShape(from + ahead, ratio, side), paintShape(101 + ahead, ratio, side)] },
          { duration: 950, easing: 'cubic-bezier(0.5, 0, 0.4, 1)', fill: 'both', pseudoElement: `::view-transition-${layer}(root)` },
        );
      run('old', WAVE, 'below');
      run('new', 0, 'above');
    })
    .catch(() => {}); // a skipped transition (hidden tab, second tap) has still changed the theme
}
