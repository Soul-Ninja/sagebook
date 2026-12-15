import { BookOpen, ChefHat, CirclePlus, Settings, type LucideIcon } from 'lucide-react';
import { Link } from '@/components/Link';
import { TimersTray } from '@/components/shell/Timers';
import type { RouteName } from '@/hooks/useRoute';
import { cn } from '@/lib/utils';
import type { Cookbook } from '@/types/recipe';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  routes: RouteName[];
}

const NAV: NavItem[] = [
  { href: '/', label: 'Cookbook', icon: BookOpen, routes: ['home', 'deleted', 'recipe', 'edit'] },
  { href: '/new', label: 'Add recipe', icon: CirclePlus, routes: ['new'] },
  { href: '/cook', label: 'Cook', icon: ChefHat, routes: ['cook', 'cookSession'] },
  { href: '/settings', label: 'Settings', icon: Settings, routes: ['settings'] },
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
      <span className="rounded-full bg-primary px-1.5 text-xs leading-5 font-semibold text-primary-foreground">
        {timerCount}
        <span className="sr-only"> {timerCount === 1 ? 'timer' : 'timers'}</span>
      </span>
    );
  }
  if (item.href === '/settings' && claimNudge) {
    return (
      <span className="size-2 rounded-full bg-destructive">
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
      className="fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-4">
        {NAV.map((item) => {
          const active = item.routes.includes(route);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-xs',
                  active ? 'bg-accent font-semibold text-accent-foreground' : 'text-muted-foreground',
                )}
              >
                {active && <span aria-hidden className="absolute top-0 left-1/2 h-0.5 w-7 -translate-x-1/2 rounded-full bg-primary" />}
                <span className="flex items-center gap-1">
                  <item.icon aria-hidden className="size-5" />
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
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col gap-6 overflow-y-auto border-r border-sidebar-border bg-sidebar p-5 text-sidebar-foreground lg:flex">
      <p className="flex items-center gap-3 px-2 pt-3 pb-2 font-cookbook text-3xl leading-none tracking-tight">
        <BookOpen aria-hidden className="size-6 shrink-0 text-sidebar-primary" />
        Sagebook
      </p>
      <nav aria-label="Main">
        <ul className="flex flex-col gap-1">
          {NAV.map((item) => {
            const active = item.routes.includes(route);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-11 items-center gap-3 rounded-md border px-3',
                    active ? 'border-sidebar-border bg-sidebar-accent font-semibold text-sidebar-accent-foreground' : 'border-transparent hover:bg-sidebar-accent',
                  )}
                >
                  <item.icon aria-hidden className="size-5" />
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
          <h2 id="sidebar-cookbooks" className="border-t border-sidebar-border px-3 pt-5 pb-2 text-xs font-semibold text-muted-foreground uppercase">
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
                      'block min-h-11 truncate rounded-md px-3 py-2.5',
                      active ? 'bg-sidebar-accent font-semibold' : 'hover:bg-sidebar-accent',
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

      <TimersTray />
    </aside>
  );
}
