import { BookOpen, ChefHat, ChevronsUpDown, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings, UserRound } from 'lucide-react';
import type { ComponentType, SVGProps } from 'react';
import { SageIcon, WorldIcon } from '@/components/shell/icons';
import { Logo, LogoMark } from '@/components/shell/Logo';
import { usePrefs } from '@/hooks/usePrefs';
import { Link } from '@/components/Link';
import { CookAvatar } from '@/components/CookProfile';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useRecipes } from '@/hooks/useCookbook';
import { useProfile } from '@/hooks/useProfile';
import { liveRecipes } from '@/lib/home';
import { thumbUrl } from '@/lib/world';
import type { User } from 'firebase/auth';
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
  { href: '/recipes', label: 'Recipes', icon: BookOpen, routes: ['home', 'deleted', 'recipe', 'edit', 'share'] },
  { href: '/discover', label: 'Discover', icon: Search, routes: ['discover', 'starter'] },
  { href: '/new', label: 'Sage', icon: SageIcon, routes: ['new'] },
  ...(WORLD_OPEN ? [{ href: '/world', label: 'World', icon: WorldIcon, routes: ['world', 'post', 'cookProfile'] } satisfies NavItem] : []),
  { href: '/cook', label: 'Cook', icon: ChefHat, routes: ['cook', 'cookSession'] },
];
/** In the rail on desktop, in the top bar on phones: the tab bar holds the five things people come for. */
const SETTINGS: NavItem = { href: '/settings', label: 'Settings', icon: Settings, routes: ['settings', 'signin', 'terms', 'privacy'] };

export interface NavStatus {
  route: RouteName;
  timerCount: number; // badge on Cook
  newReplies: number; // badge on World
  claimNudge: boolean; // dot on Settings
  guest: boolean;
}

/** Badge / dot for an item, with text a screen reader announces (not color or shape alone). */
function Marker({ item, timerCount, newReplies, claimNudge }: { item: NavItem } & Omit<NavStatus, 'route' | 'guest'>) {
  const [n, one, many] = item.href === '/cook' ? [timerCount, 'timer', 'timers'] : item.href === '/world' ? [newReplies, 'new reply', 'new replies'] : [0];
  if (n > 0) {
    return (
      <span className="rounded-full border-2 border-ink bg-ivory px-1.5 text-xs leading-4 font-extrabold text-ink">
        {n}
        <span className="sr-only"> {n === 1 ? one : many}</span>
      </span>
    );
  }
  if (item.href === '/settings' && claimNudge) {
    return (
      <span className="size-3 rounded-full border-2 border-ink bg-ivory">
        <span className="sr-only">(create an account)</span>
      </span>
    );
  }
  return null;
}

/** < 1024 px: Settings, in the top bar. */
export const SettingsGear = ({ active, claimNudge }: { active: boolean; claimNudge: boolean }) => (
  <Link href="/settings" aria-current={active ? 'page' : undefined} className={cn('relative -mr-2 flex size-11 items-center justify-center rounded-md outline-offset-[-4px] hover:text-sun', active && 'text-sun')}>
    <Settings aria-hidden className="size-6" strokeWidth={2.2} />
    <span className="sr-only">Settings</span>
    <span className="absolute top-1 right-1 flex"><Marker item={SETTINGS} timerCount={0} newReplies={0} claimNudge={claimNudge} /></span>
  </Link>
);

/** < 1024 px: fixed bottom bar, icon + label, thumb zone. */
export function BottomNav({ route, timerCount, newReplies }: NavStatus) {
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
                  <Marker item={item} timerCount={timerCount} newReplies={newReplies} claimNudge={false} />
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

/**
 * ≥ 1024 px, three parts: name and destinations stay at the top, cookbooks scroll in the middle, timers and the cook's
 * account stay at the foot. Shrinks to a strip of icons and back.
 */
export function Sidebar({ user, route, timerCount, newReplies, claimNudge, guest, cookbooks, activeCookbookId }: NavStatus & { user: User; cookbooks: Cookbook[]; activeCookbookId: string | null }) {
  const [{ smallSidebar: small }, setPrefs] = usePrefs();
  const { recipes } = useRecipes(user.uid);
  const live = liveRecipes(recipes);
  const Panel = small ? PanelLeftOpen : PanelLeftClose;
  const toggle = small ? 'Open the sidebar' : 'Shrink the sidebar';
  return (
    <aside id="sidebar" className={cn('on-ink fixed inset-y-0 left-0 z-40 hidden w-(--side) flex-col overflow-x-hidden whitespace-nowrap transition-[width] duration-200 ease-out motion-reduce:transition-none lg:flex', small ? 'px-3' : 'px-4')}>
      <div className={cn('flex shrink-0 items-center border-b-[3px] border-line', small ? 'flex-col gap-1 pt-4 pb-3' : 'justify-between gap-2 py-4 pl-1')}>
        <Link href="/" className="inline-block rounded-md text-[2rem] leading-none transition-[rotate] duration-200 hover:-rotate-2">
          {small ? <><LogoMark className="size-11" /><span className="sr-only">Sagebook</span></> : <Logo />}
        </Link>
        <button type="button" onClick={() => setPrefs({ smallSidebar: !small })} aria-expanded={!small} aria-controls="sidebar" aria-label={toggle} title={toggle} className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground outline-offset-[-4px] transition-colors duration-150 hover:bg-secondary hover:text-sun">
          <Panel aria-hidden className="size-5.5" strokeWidth={2.2} />
        </button>
      </div>

      <nav aria-label="Main" className="shrink-0 pt-4">
        <ul className="flex flex-col gap-1">
          {[...NAV, SETTINGS].map((item) => {
            const active = item.routes.includes(route) && !(route === 'home' && activeCookbookId);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  title={small ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex min-h-11.5 items-center text-[1.0625rem] font-bold',
                    small ? 'justify-center' : 'gap-3 px-4',
                    active ? 'tag text-ink [--tag-edge:var(--sun)] [--tag:var(--sun)]' : cn('transition-[translate,color] duration-150 hover:text-sun', !small && 'hover:translate-x-1'),
                  )}
                >
                  <item.icon aria-hidden className={small ? 'size-6' : 'size-5.5'} strokeWidth={active ? 2.8 : 2.2} />
                  <span className={small ? 'sr-only' : 'flex-1'}>{item.label}</span>
                  {item.href === '/recipes' && !small && live.length > 0 && <Count n={live.length} className={active ? 'text-ink' : undefined} />}
                  <span className={small ? 'absolute top-0.5 right-1' : 'contents'}><Marker item={item} timerCount={timerCount} newReplies={newReplies} claimNudge={claimNudge} /></span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <nav aria-labelledby="sidebar-cookbooks" className="mt-5 flex min-h-0 flex-1 flex-col">
        <div className={cn('flex shrink-0 items-center justify-between', small ? 'border-t-[3px] border-line pt-3' : 'pl-4')}>
          <h2 id="sidebar-cookbooks" className={small ? 'sr-only' : 'text-base font-semibold text-muted-foreground'}>Cookbooks</h2>
          {!small && <Link href="/recipes?newbook" aria-label="New cookbook" title="New cookbook" className="flex size-11 items-center justify-center rounded-lg outline-offset-[-4px] transition-colors duration-150 hover:bg-secondary hover:text-sun"><Plus aria-hidden className="size-5" strokeWidth={2.6} /></Link>}
        </div>
        <ul className={cn('flex min-h-0 flex-col gap-0.5 overflow-y-auto pb-3 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]', small && 'items-center gap-2')}>
          {cookbooks.map((c) => {
            const active = route === 'home' && activeCookbookId === c.id;
            const count = live.filter((r) => r.cookbookId === c.id).length;
            return (
              <li key={c.id} className="max-w-full shrink-0">
                <Link
                  href={`/recipes?cookbook=${encodeURIComponent(c.id)}`}
                  aria-current={active ? 'page' : undefined}
                  title={c.title}
                  className={cn(
                    'flex min-h-11 items-center rounded-md outline-offset-[-3px]',
                    small ? 'display w-11 justify-center border-2 pt-1 text-2xl' : 'gap-3 px-4 font-semibold',
                    active ? 'border-sun bg-secondary text-sun' : 'border-border transition-colors duration-150 hover:bg-secondary hover:text-sun',
                  )}
                >
                  {small ? <><span aria-hidden>{[...c.title.trim()][0]}</span><span className="sr-only">{c.title}</span></> : <><span className="min-w-0 flex-1 truncate">{c.title}</span><Count n={count} /></>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className={cn('flex shrink-0 flex-col pb-3', small ? 'gap-3' : 'gap-4')}>
        <TimersTray small={small} />
        {guest && !small && (
          <div className="rounded-lg border-[2.5px] border-sun bg-card p-4 whitespace-normal">
            <p className="display text-2xl text-sun">Keep your recipes safe</p>
            <p className="mt-1.5 text-[0.9375rem] leading-snug text-muted-foreground">They're only on this device for now.</p>
            <Button asChild className="mt-3 h-11 w-full"><Link href="/signin?new">Create account</Link></Button>
          </div>
        )}
        <div className="border-t-[3px] border-line pt-3">{guest ? <GuestRow small={small} /> : <AccountMenu user={user} small={small} />}</div>
      </div>
    </aside>
  );
}

const Count = ({ n, className }: { n: number; className?: string }) => <span className={cn('tabular text-sm font-bold text-muted-foreground', className)}>{n}<span className="sr-only"> {n === 1 ? 'recipe' : 'recipes'}</span></span>;

const ACCOUNT_ROW = 'flex min-h-13 w-full cursor-pointer items-center rounded-lg text-left outline-offset-[-3px] transition-colors duration-150 hover:bg-secondary';
const rowSpace = (small: boolean) => (small ? 'justify-center' : 'gap-3 px-2');

const GuestRow = ({ small }: { small: boolean }) => (
  <Link href="/signin" title={small ? 'Sign in' : undefined} className={cn(ACCOUNT_ROW, rowSpace(small))}>
    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border-[2.5px] border-border"><UserRound aria-hidden className="size-5" strokeWidth={2.6} /></span>
    <span className={small ? 'sr-only' : 'min-w-0 flex-1'}><span className="block font-bold">Sign in</span><span className="block text-sm text-muted-foreground">You're a guest</span></span>
  </Link>
);

/** Who is signed in, and what belongs to them. */
function AccountMenu({ user, small }: { user: User; small: boolean }) {
  const { profile } = useProfile(user.uid);
  const name = profile?.displayName ?? user.displayName ?? user.email?.split('@')[0] ?? 'Your account';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn(ACCOUNT_ROW, 'aria-expanded:bg-secondary', rowSpace(small))} title={small ? name : undefined}>
        <CookAvatar name={name} photoUrl={profile?.photoUrl && thumbUrl(profile.photoUrl, 200)} className="size-10" />
        <span className={small ? 'sr-only' : 'min-w-0 flex-1'}><span className="block truncate font-bold">{name}</span><span className="block truncate text-sm text-muted-foreground">{profile ? 'Cook profile' : 'Your account'}</span></span>
        {!small && <ChevronsUpDown aria-hidden className="size-5 shrink-0 text-muted-foreground" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" className="min-w-56">
        {WORLD_OPEN && profile && <DropdownMenuItem asChild><Link href={`/u/${encodeURIComponent(user.uid)}`}>See my cook page</Link></DropdownMenuItem>}
        {WORLD_OPEN && <DropdownMenuItem asChild><Link href="/settings#profile">{profile ? 'Edit my cook profile' : 'Make a cook profile'}</Link></DropdownMenuItem>}
        <DropdownMenuItem asChild><Link href="/deleted">Deleted recipes</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/settings#account">Account and sign out</Link></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
