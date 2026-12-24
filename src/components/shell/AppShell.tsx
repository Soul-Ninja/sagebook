import { WifiOff } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Logo } from '@/components/shell/Logo';
import { BottomNav, Sidebar } from '@/components/shell/Nav';
import { TimerChip } from '@/components/shell/Timers';
import { Link } from '@/components/Link';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { UserProvider, useAuthState } from '@/hooks/useAuth';
import { useCookbooks } from '@/hooks/useCookbooks';
import { useOnline } from '@/hooks/useOnline';
import { useRoute } from '@/hooks/useRoute';
import { useTimerAlerts, useTimers } from '@/hooks/useTimers';
import { shouldNudgeClaim } from '@/services/firebase';
import { ensureDefaultCookbook } from '@/services/recipes';
import type { User } from 'firebase/auth';

function FullScreen({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center p-6">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <Logo className="mb-2 text-2xl" markClassName="size-8" />
        {children}
      </div>
    </main>
  );
}

/** Sign-in gate, then the shell. Pages render only once there is a user (guest or Google). */
export function AppShell({ children }: { children: ReactNode }) {
  const auth = useAuthState();

  if (auth.status === 'loading') {
    return (
      <FullScreen>
        <p role="status">Opening your cookbook…</p>
      </FullScreen>
    );
  }
  if (auth.status === 'error') {
    return (
      <FullScreen>
        <h1 className="font-heading text-2xl">
          {auth.offline ? 'Sagebook needs a connection the first time it opens' : "Couldn't open Sagebook"}
        </h1>
        <p className="max-w-sm text-muted-foreground">
          {auth.offline
            ? 'Connect to the internet once to set up this device. After that, Sagebook works offline.'
            : 'Something went wrong while signing you in. Check your connection and try again.'}
        </p>
        <Button className="h-11 px-6" onClick={auth.retry}>
          Try again
        </Button>
      </FullScreen>
    );
  }
  return (
    <UserProvider value={auth.user}>
      <Shell user={auth.user}>{children}</Shell>
    </UserProvider>
  );
}

function Shell({ user, children }: { user: User; children: ReactNode }) {
  const route = useRoute();
  const online = useOnline();
  const { cookbooks } = useCookbooks(user.uid);
  const { timers } = useTimers();
  const status = { route: route.name, timerCount: timers.length, claimNudge: shouldNudgeClaim(user) };
  const cooking = route.name === 'cookSession'; // full-screen HUD: no nav, no chip
  useTimerAlerts();

  // First run: a default cookbook, so the first recipe has somewhere to go (UI-PLAN §0).
  useEffect(() => {
    ensureDefaultCookbook(user.uid).catch(console.error);
  }, [user.uid]);

  // Route change → focus the page <h1> so screen readers and keyboards start at the new page.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    // navigate() has already scrolled a new page to the top; Back keeps the place it returned to.
    document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
  }, [route.url]);

  return (
    <div className={cooking ? 'min-h-dvh' : 'min-h-dvh lg:pl-64'}>
      {!cooking && (
        <Sidebar {...status} cookbooks={cookbooks} activeCookbookId={route.search.get('cookbook')} />
      )}
      {!cooking && (
        <header className="sticky top-0 z-30 flex h-14 items-center border-b bg-background/95 px-4 backdrop-blur-sm lg:hidden">
          <Link href="/" className="-mx-1 rounded-md px-1"><Logo className="text-[1.375rem]" markClassName="size-7" /></Link>
        </header>
      )}
      {!online && (
        <p role="status" className="sticky top-14 z-30 flex items-center justify-center gap-2 bg-saffron px-4 py-1.5 text-sm text-ink lg:top-0">
          <WifiOff aria-hidden className="size-4 shrink-0" />
          Offline — changes are saved on this device and sync when you reconnect.
        </p>
      )}
      <main className={cooking ? 'mx-auto max-w-5xl px-4 pt-4' : cn('mx-auto px-4 pt-5 pb-[calc(9rem+env(safe-area-inset-bottom))] sm:px-8 lg:pt-10 lg:pb-16', route.name === 'home' ? 'max-w-6xl' : 'max-w-5xl')}>
        {children}
      </main>
      {!cooking && route.name !== 'cook' && <TimerChip />}{/* the Cook tab lists every timer itself */}
      {!cooking && <BottomNav {...status} />}
    </div>
  );
}
