import { WifiOff } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Footer } from '@/components/shell/Footer';
import { Logo } from '@/components/shell/Logo';
import { BottomNav, SettingsGear, Sidebar } from '@/components/shell/Nav';
import { TimerChip } from '@/components/shell/Timers';
import { Link } from '@/components/Link';
import { Button } from '@/components/ui/button';
import { UserProvider, useAuthState } from '@/hooks/useAuth';
import { useCookbooks } from '@/hooks/useCookbooks';
import { useCountReplies, useReplyNews } from '@/hooks/useNewReplies';
import { useOnline } from '@/hooks/useOnline';
import { pageOf, useRoute } from '@/hooks/useRoute';
import { useTimerAlerts, useTimers } from '@/hooks/useTimers';
import { shouldNudgeClaim } from '@/services/firebase';
import { resumeMove } from '@/services/account';
import { KEYS, writeLocal } from '@/services/device';
import { ensureDefaultCookbook } from '@/services/recipes';
import type { User } from 'firebase/auth';

function FullScreen({ children }: { children: ReactNode }) {
  return (
    <main className="band on-sun flex min-h-dvh flex-col items-center justify-center p-6">
      <div className="flex max-w-md flex-col items-center gap-5 text-center text-lg">
        <Logo className="mb-4 text-[clamp(3.5rem,16vw,6rem)]" />
        {children}
      </div>
    </main>
  );
}

const OPENING_MS = 2000;
let opened = false; // shown since this page loaded: coming back in from the landing page doesn't play it again

/**
 * Holds the opening screen long enough to be seen when the app is opened on its home page. Links straight to
 * a recipe or a cooking session skip it: nobody should wait mid-cook.
 */
function useOpening(): boolean {
  const [opening, setOpening] = useState(() => !opened && location.pathname === '/recipes');
  useEffect(() => {
    const t = setTimeout(() => { opened = true; setOpening(false); }, OPENING_MS);
    return () => clearTimeout(t);
  }, []);
  return opening;
}

/** Sign-in gate, then the shell. Pages render only once there is a user (guest or Google). */
export function AppShell({ children }: { children: ReactNode }) {
  const auth = useAuthState();
  const opening = useOpening();

  if (auth.status === 'loading' || (opening && auth.status === 'ready')) {
    return (
      <FullScreen>
        <p role="status">Opening your cookbook…</p>
      </FullScreen>
    );
  }
  if (auth.status === 'error') {
    return (
      <FullScreen>
        <h1 className="display text-4xl">
          {auth.offline ? 'Sagebook needs a connection the first time it opens' : "Couldn't open Sagebook"}
        </h1>
        <p className="max-w-sm">
          {auth.offline
            ? 'Connect to the internet once to set up this device. After that, Sagebook works offline.'
            : 'Something went wrong while signing you in. Check your connection and try again.'}
        </p>
        <Button className="h-12 px-8" onClick={auth.retry}>
          Try again
        </Button>
      </FullScreen>
    );
  }
  return (
    <UserProvider value={auth}>
      <Shell user={auth.user}>{children}</Shell>
    </UserProvider>
  );
}

function Shell({ user, children }: { user: User; children: ReactNode }) {
  const route = useRoute();
  const online = useOnline();
  const { cookbooks } = useCookbooks(user.uid);
  const { timers } = useTimers();
  useCountReplies(user);
  const newReplies = useReplyNews(user.uid).reduce((n, f) => n + f.count, 0);
  const status = { newReplies, route: route.name, timerCount: timers.length, claimNudge: shouldNudgeClaim(user), guest: user.isAnonymous };
  const cooking = route.name === 'cookSession'; // full-screen HUD: no nav, no chip
  useTimerAlerts();

  // First run: a default cookbook, so the first recipe has somewhere to go (UI-PLAN §0).
  useEffect(() => {
    ensureDefaultCookbook(user.uid).catch(console.error);
  }, [user.uid]);

  useEffect(() => writeLocal(KEYS.member, !user.isAnonymous || undefined), [user.isAnonymous]);

  // A guest's recipes that were on their way into this account when the page closed or the connection dropped.
  useEffect(() => {
    if (!online) return;
    resumeMove(user).then((n) => { if (n) toast(`${n} guest ${n === 1 ? 'recipe' : 'recipes'} moved into your account.`); }).catch(console.error);
  }, [user, online]);

  // Route change → focus the page <h1> so screen readers and keyboards start at the new page.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    // navigate() has already scrolled a new page to the top; Back keeps the place it returned to.
    document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a filter on the same page must not take the focus
  }, [pageOf(route)]);

  return (
    <div className={cooking ? 'min-h-dvh' : 'flex min-h-dvh flex-col transition-[padding] duration-200 ease-out motion-reduce:transition-none lg:pl-(--side)'}>
      {!cooking && (
        <Sidebar {...status} user={user} cookbooks={cookbooks} activeCookbookId={route.search.get('cookbook')} />
      )}
      {!cooking && (
        <header className="on-ink sticky top-0 z-30 flex h-14 items-center px-4 sm:px-8 lg:hidden">
          <Link href="/" className="-mx-1 inline-flex min-h-11 items-center rounded-md px-1"><Logo className="text-[1.75rem]" /></Link>
          <span className="ml-auto" />
          {user.isAnonymous && route.name !== 'signin' && <Link href="/signin" className="inline-flex min-h-11 items-center rounded-md px-2 font-bold text-sun underline-offset-4 hover:underline">Sign in</Link>}
          <SettingsGear active={route.name === 'settings'} claimNudge={status.claimNudge} />
        </header>
      )}
      {!online && (
        <p role="status" className="sticky top-14 z-30 flex items-center justify-center gap-2 border-b-[3px] border-ink bg-ivory px-4 py-1.5 text-sm font-bold text-ink lg:top-0">
          <WifiOff aria-hidden className="size-4 shrink-0" />
          Offline — changes are saved on this device and sync when you reconnect.
        </p>
      )}
      <main className={cooking ? 'mx-auto max-w-5xl px-4 pt-4' : 'page grow overflow-x-clip pb-24'}>
        {children}
      </main>
      {!cooking && <Footer route={route.name} />}
      {!cooking && route.name !== 'cook' && <TimerChip />}{/* the Cook tab lists every timer itself */}
      {!cooking && <BottomNav {...status} />}
    </div>
  );
}
