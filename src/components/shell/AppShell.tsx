import { WifiOff } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Logo } from '@/components/shell/Logo';
import { BottomNav, Sidebar } from '@/components/shell/Nav';
import { TimerChip } from '@/components/shell/Timers';
import { Button } from '@/components/ui/button';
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
      <div className="index-card flex max-w-sm flex-col items-center gap-4 px-6 py-8 text-center">
        <span aria-hidden className="pin-head absolute -top-1.5 left-1/2 -translate-x-1/2" />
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
        <h1 className="font-heading text-2xl font-bold">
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
  const board = route.name === 'home' || route.name === 'recipe' || cooking; // these lay out their own surfaces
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
    document.querySelector<HTMLElement>('main h1')?.focus();
  }, [route.url]);

  return (
    <div className={cooking ? 'min-h-dvh' : 'min-h-dvh lg:pl-64'}>
      {!cooking && (
        <Sidebar {...status} cookbooks={cookbooks} activeCookbookId={route.search.get('cookbook')} />
      )}
      {!cooking && (
        <header className="flex items-center bg-walnut px-4 py-2.5 text-walnut-foreground lg:hidden">
          <Logo className="text-xl" markClassName="size-7" />
        </header>
      )}
      {!online && (
        <p role="status" className="sticky top-0 z-30 flex items-center justify-center gap-2 bg-note-yellow px-4 py-1.5 text-sm text-walnut shadow-sm">
          <WifiOff aria-hidden className="size-4 shrink-0" />
          Offline — changes are saved on this device and sync when you reconnect.
        </p>
      )}
      <main className={cooking ? 'mx-auto max-w-5xl px-4 pt-4' : 'mx-auto max-w-5xl px-4 pt-6 pb-[calc(9rem+env(safe-area-inset-bottom))] sm:px-8 lg:pt-10 lg:pb-10'}>
        {board ? (
          children
        ) : (
          <div className="index-card px-4 pt-6 pb-8 sm:px-8">
            <span aria-hidden className="pin-head absolute -top-1.5 left-1/2 -translate-x-1/2" />
            {children}
          </div>
        )}
      </main>
      {!cooking && route.name !== 'cook' && <TimerChip />}{/* the Cook tab lists every timer itself */}
      {!cooking && <BottomNav {...status} />}
    </div>
  );
}
