import { ProfileForm } from '@/components/CookProfile';
import { Link } from '@/components/Link';
import { PageTitle } from '@/components/PageTitle';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useClaimAccount, useDownloadData, useSignOut } from '@/hooks/useAccount';
import { useUser } from '@/hooks/useAuth';
import { useOnline } from '@/hooks/useOnline';
import { useProfile } from '@/hooks/useProfile';
import { useAlertPermission } from '@/hooks/useTimers';
import { WORLD_OPEN } from '@/lib/world';

const Section = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => (
  <section aria-labelledby={id} className="grid gap-x-12 gap-y-3 border-b-[3px] border-ink py-10 text-lg first-of-type:pt-0 last-of-type:border-b-0 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
    <h2 id={id} className="display text-5xl">{title}</h2>
    <div className="min-w-0 max-w-2xl">{children}</div>
  </section>
);

function CookProfile({ uid }: { uid: string }) {
  const { profile, status } = useProfile(uid);
  const online = useOnline();
  return (
    <Section id="profile" title="Your cook profile">
      <p className="mb-4 max-w-xl">The name, picture and bio on recipes you share with the world. Anyone can see it. Your email stays private.</p>
      {status === 'error' || (status === 'loading' && !online)
        ? <p role="status" className="text-sm text-muted-foreground">Couldn't load your profile. Connect to the internet and reload.</p>
        : status === 'loading' ? <Skeleton className="h-48 max-w-xl" /> : <ProfileForm profile={profile} />}
    </Section>
  );
}

export default function Settings() {
  const user = useUser();
  const online = useOnline();
  const claim = useClaimAccount();
  const data = useDownloadData(user);
  const signOut = useSignOut();
  const alerts = useAlertPermission();

  return (
    <>
      <PageTitle sticker="shaker">Settings</PageTitle>

      <Section id="account" title="Account">
        {user.isAnonymous ? (
          <>
            <p>You're using Sagebook as a guest on this device. If you clear your browser data or lose this device, your recipes are gone.</p>
            <Button className="mt-4 h-12 px-6" onClick={claim.claim} disabled={!online || claim.state === 'busy'} aria-busy={claim.state === 'busy'}>
              Continue with Google
            </Button>
            {!online && <p className="mt-2 text-sm text-muted-foreground">Connect to the internet to claim your account.</p>}
            <div role="status" aria-live="polite" className="mt-2 text-sm">
              {claim.state === 'blocked' && <p className="text-destructive">Your browser blocked the sign-in window. Allow pop-ups for Sagebook, then try again.</p>}
              {claim.state === 'error' && <p className="text-destructive">Couldn't connect to Google. Check your connection and try again.</p>}
            </div>
            {claim.state === 'in-use' && (
              <div role="alert" className="note mt-4 p-4">
                <p>This Google account already has a Sagebook account. Merging isn't available yet — your recipes here are safe on this device.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button variant="outline" className="h-11" onClick={data.download}>Download my data</Button>
                  <Button variant="ghost" className="h-11" onClick={claim.claim}>Use a different Google account</Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            {claim.state === 'done' && <p role="status" className="mb-2">Account claimed — signed in as {user.email ?? user.displayName}.</p>}
            <p>Signed in as <span className="font-medium">{user.displayName ?? user.email}</span>{user.displayName && user.email ? ` (${user.email})` : ''}.</p>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="mt-4 h-12 px-6" disabled={signOut.state === 'busy'}>Sign out</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogTitle>Sign out of Sagebook?</AlertDialogTitle>
                <AlertDialogDescription>Your recipes stay in your Google account. This device's copy is cleared and it will start a new guest session.</AlertDialogDescription>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={signOut.signOut}>Sign out</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            <div role="status" aria-live="polite" className="mt-2 text-sm">
              {signOut.state === 'unsynced' && <p className="text-destructive">Some changes haven't synced yet. Connect to the internet before signing out.</p>}
              {signOut.state === 'error' && <p className="text-destructive">Couldn't sign out. Try again.</p>}
            </div>
          </>
        )}
      </Section>

      {WORLD_OPEN && !user.isAnonymous && <CookProfile uid={user.uid} />}

      <Section id="data" title="Your data">
        <p>Download a copy of your cookbooks, recipes (including deleted ones) and events as a JSON file.</p>
        <Button variant="outline" className="mt-4 h-12 px-6" onClick={data.download} disabled={data.state === 'busy'} aria-busy={data.state === 'busy'}>Download my data</Button>
        <div role="status" aria-live="polite" className="mt-2 text-sm">
          {data.state === 'done' && <p>Downloaded your backup.{data.offline ? " Made from this device's copy — changes from other devices may be missing." : ''}</p>}
          {data.state === 'error' && <p className="text-destructive">Couldn't create your backup. Try again.</p>}
        </div>
      </Section>

      <Section id="alerts" title="Timer alerts">
        {alerts.permission === 'granted' && <p>On. You'll get an alert when a timer ends while Sagebook is open in the background.</p>}
        {alerts.permission === 'denied' && <p>Timer alerts are blocked — allow notifications for Sagebook in your browser settings.</p>}
        {alerts.permission === 'unsupported' && <p>This browser can't show timer alerts. Finished timers still show and beep inside Sagebook.</p>}
        {alerts.permission === 'default' && (
          <>
            <p>Off. Turn on alerts to hear about finished timers when you switch apps (Sagebook must stay open in the background).</p>
            <Button variant="outline" className="mt-4 h-12 px-6" onClick={alerts.request}>Turn on alerts</Button>
          </>
        )}
      </Section>

      <Section id="about" title="About">
        <p>Sagebook, your personal cookbook.</p>
        {WORLD_OPEN && (
          <p className="mt-1 flex gap-6 font-bold">
            <Link href="/terms" className="inline-flex min-h-11 items-center underline">Terms of Use</Link>
            <Link href="/privacy" className="inline-flex min-h-11 items-center underline">Privacy</Link>
          </p>
        )}
      </Section>
    </>
  );
}
