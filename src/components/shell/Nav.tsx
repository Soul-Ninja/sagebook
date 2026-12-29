import { BookOpen, ChefHat, CirclePlus, Settings } from 'lucide-react';
import type { ComponentType, SVGProps } from 'react';
import { WorldIcon } from '@/components/shell/icons';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Logo } from '@/components/shell/Logo';
import { Link } from '@/components/Link';
import { TimersTray } from '@/components/shell/Timers';
import type { RouteName } from '@/hooks/useRoute';
import { cn } from '@/lib/utils';
import { WORLD_OPEN } from '@/lib/world';
import type { Cookbook } from '@/types/recipe';

interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<Pick<SVGProps<SVGSVGElement>, 'className' | 'strokeWidth' | 'aria-hidden'>>;
  routes: RouteName[];
}

const NAV: NavItem[] = [
  { href: '/', label: 'Cookbook', icon: BookOpen, routes: ['home', 'deleted', 'recipe', 'edit', 'share', 'starter'] },
  ...(WORLD_OPEN ? [{ href: '/world', label: 'World', icon: WorldIcon, routes: ['world', 'post', 'cookProfile'] } satisfies NavItem] : []),
  { href: '/new', label: 'Add recipe', icon: CirclePlus, routes: ['new'] },
  { href: '/cook', label: 'Cook', icon: ChefHat, routes: ['cook', 'cookSession'] },
  { href: '/settings', label: 'Settings', icon: Settings, routes: ['settings', 'terms', 'privacy'] },
];

export interface NavStatus {
  route: RouteName;
  timerCount: number; // badge on Cook
  claimNudge: boolean; // dot on Settings
}

/** Badge / dot for an item, with text a screen reader announces (not color or shape alone). */
function Marker({ item, timerCount, claimNudge }: { item: NavItem } & Omit<NavStatus, 'route'>) {
  if (item.href === '/cook' && timerCount > 0) {
    return (
      <span className="rounded-full border-2 border-ink bg-ivory px-1.5 text-xs leading-4 font-extrabold text-ink">
        {timerCount}
        <span className="sr-only"> {timerCount === 1 ? 'timer' : 'timers'}</span>
      </span>
    );
  }
  if (item.href === '/settings' && claimNudge) {
    return (
      <span className="size-3 rounded-full border-2 border-ink bg-ivory">
        <span className="sr-only">(claim your account)</span>
      </span>
    );
  }
  return null;
}

/** < 1024 px: fixed bottom bar, icon + label, thumb zone. */
export function BottomNav({ route, timerCount, claimNudge }: NavStatus) {
  return (
    <nav
      aria-label="Main"
      className="on-ink fixed inset-x-0 bottom-0 z-40 border-t-[3px] border-sun pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className={cn('grid', WORLD_OPEN ? 'grid-cols-5' : 'grid-cols-4')}>
        {NAV.map((item) => {
          const active = item.routes.includes(route);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-15 flex-col items-center justify-center gap-0.5 px-0.5 text-xs font-bold outline-offset-[-4px]',
                  active ? 'text-sun' : 'text-ivory hover:text-sun',
                )}
              >
                {/* The active tab is a sun sticker popping out of the bar. */}
                <span className={cn('flex items-center gap-1 rounded-lg border-2 px-2.5 py-1 transition-[translate,rotate,background-color] duration-200 motion-reduce:transition-none ease-[cubic-bezier(0.2,1.6,0.4,1)]', active ? '-translate-y-1 -rotate-4 border-ink bg-sun text-ink' : 'border-transparent')}>
                  <item.icon aria-hidden className="size-5" strokeWidth={active ? 2.8 : 2.2} />
                  <Marker item={item} timerCount={timerCount} claimNudge={claimNudge} />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** ≥ 1024 px: destinations, then cookbooks as links, then the running-timers tray. */
export function Sidebar({
  route,
  timerCount,
  claimNudge,
  cookbooks,
  activeCookbookId,
}: NavStatus & { cookbooks: Cookbook[]; activeCookbookId: string | null }) {
  return (
    <aside className="on-ink fixed inset-y-0 left-0 z-40 hidden w-64 flex-col gap-7 overflow-y-auto p-5 lg:flex">
      <p className="px-1 pt-3 pb-1 text-[2.25rem] leading-none">
        <Link href="/" className="inline-block rounded-md transition-[rotate] duration-200 hover:-rotate-2"><Logo /></Link>
      </p>
      <nav aria-label="Main">
        <ul className="flex flex-col gap-1.5">
          {NAV.map((item) => {
            const active = item.routes.includes(route);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-12 items-center gap-3 px-4 text-lg font-bold',
                    active ? 'tag text-ink [--tag-edge:var(--sun)] [--tag:var(--sun)]' : 'transition-[translate,color] duration-150 hover:translate-x-1 hover:text-sun',
                  )}
                >
                  <item.icon aria-hidden className="size-5.5" strokeWidth={active ? 2.8 : 2.2} />
                  <span className="flex-1">{item.label}</span>
                  <Marker item={item} timerCount={timerCount} claimNudge={claimNudge} />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {cookbooks.length > 0 && (
        <nav aria-labelledby="sidebar-cookbooks">
          <h2 id="sidebar-cookbooks" className="display border-t-[3px] border-line px-3 pt-5 pb-2 text-2xl text-sun">
            Cookbooks
          </h2>
          <ul className="flex flex-col gap-1">
            {cookbooks.map((c) => {
              const active = route === 'home' && activeCookbookId === c.id;
              return (
                <li key={c.id}>
                  <Link
                    href={`/?cookbook=${encodeURIComponent(c.id)}`}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'block min-h-11 truncate rounded-md border-2 px-3 py-2 font-semibold',
                      active ? 'border-sun text-sun' : 'border-transparent hover:border-border',
                    )}
                    title={c.title}
                  >
                    {c.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      <div className="mt-auto flex flex-col gap-5">
        <TimersTray />
        <ThemeToggle label className="border-t-[3px] border-line px-4 pt-3 text-lg transition-colors duration-150 hover:text-sun" />
      </div>
    </aside>
  );
}
