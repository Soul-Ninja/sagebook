import { BellRing, Check, Download } from 'lucide-react';
import { useId, useSyncExternalStore } from 'react';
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
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useClaimAccount, useDownloadData, useSignOut } from '@/hooks/useAccount';
import { useUser } from '@/hooks/useAuth';
import { useOnline } from '@/hooks/useOnline';
import { usePrefs } from '@/hooks/usePrefs';
import { useProfile } from '@/hooks/useProfile';
import { useAlertPermission } from '@/hooks/useTimers';
import { WORLD_OPEN } from '@/lib/world';
import { tryAlert } from '@/services/alerts';
import { canInstall, install, isInstalled, subscribeInstall } from '@/services/install';
import { ABOUT_MAX, paintTheme, type Theme } from '@/services/prefs';

const Section = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => (
  <section id={id} aria-labelledby={`${id}-title`} className="grid scroll-mt-16 gap-x-12 gap-y-4 border-b-[3px] py-11 text-lg last-of-type:border-b-0 lg:scroll-mt-2 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
    <h2 id={`${id}-title`} className="display text-5xl">{title}</h2>
    <div className="min-w-0 max-w-2xl">{children}</div>
  </section>
);

/** One on/off setting. The whole row is the switch's label. */
function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-start gap-5 border-b-2 border-line py-4 first:pt-0 last:border-b-0">
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <span className="block font-bold">{label}</span>
        <span id={`${id}-hint`} className="block text-base text-muted-foreground">{hint}</span>
      </label>
      <Switch id={id} aria-describedby={`${id}-hint`} checked={checked} onCheckedChange={onChange} className="mt-1" />
    </div>
  );
}

const THEMES: [Theme, string][] = [['light', 'Light'], ['dark', 'Dark'], ['system', 'Same as device']];

/** A corner of the poster wall by day or by night. */
function WallSample({ dark }: { dark: boolean }) {
  const [page, band, letter] = dark ? ['#1d1a13', '#080808', '#ffc800'] : ['#fffdf3', '#ffc800', '#fffdf3'];
  return (
    <svg viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice" aria-hidden className="block size-full">
      <path fill={page} d="M0 0h120v80H0z" />
      <path fill={band} d="M0 0h120v26H0z" />
      <path fill="#ffc800" d="M14 25h5v11a2.5 2.5 0 0 1-5 0zM52 25h6v17a3 3 0 0 1-6 0zM98 25h5v9a2.5 2.5 0 0 1-5 0z" />
      <path fill={letter} stroke="#080808" strokeWidth={dark ? 0 : 2.5} strokeLinejoin="round" d="M12 9l34-1 1 9-35 1z" />
      <path fill="#ffc800" stroke="#080808" strokeWidth="2.5" d="M12 49h42v40H12z" />
      <path fill={dark ? '#fffdf3' : '#080808'} stroke="#080808" strokeWidth="2.5" d="M66 49h42v40H66z" />
      <circle cx="42" cy="72" r="8" fill="#fffdf3" stroke="#080808" strokeWidth="2.5" />
      <circle cx="96" cy="72" r="8" fill="#ffc800" stroke={dark ? '#080808' : '#fffdf3'} strokeWidth="2.5" />
    </svg>
  );
}

function Look() {
  const [prefs, set] = usePrefs();
  return (
    <Section id="look" title="Look">
      <fieldset>
        <legend className="mb-3 font-bold">Theme</legend>
        <div className="grid max-w-xl grid-cols-3 gap-3 sm:gap-4">
          {THEMES.map(([value, label]) => (
            <label key={value} className="group/theme cursor-pointer">
              <input type="radio" name="theme" value={value} checked={prefs.theme === value} onChange={() => paintTheme(value)} className="peer sr-only" />
              <span className="relative block aspect-[3/2] overflow-clip rounded-lg border-[3px] shadow-none transition-[translate,box-shadow] duration-150 group-hover/theme:-translate-y-0.5 peer-checked:shadow-[0_0_0_4px_var(--sun)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-[7px] peer-focus-visible:outline-ring">
                {value === 'system'
                  ? <><WallSample dark={false} /><span className="absolute inset-0 [clip-path:polygon(58%_0,100%_0,100%_100%,42%_100%)]"><WallSample dark /></span></>
                  : <WallSample dark={value === 'dark'} />}
              </span>
              <span className="mt-2.5 flex items-start gap-1.5 text-base leading-tight font-semibold peer-checked:font-extrabold">
                {prefs.theme === value && <Check aria-hidden className="size-4.5 shrink-0 stroke-[4]" />}{label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-8">
        <Toggle label="Larger text" hint="Makes everything in Sagebook a little bigger." checked={prefs.largeText} onChange={(largeText) => set({ largeText })} />
        <Toggle label="Less movement" hint="Turns off the running paint, tilting posters and other animation." checked={prefs.calm} onChange={(calm) => set({ calm })} />
      </div>
    </Section>
  );
}

const SERVINGS = [1, 2, 3, 4, 5, 6, 8, 10, 12];

function Cooking() {
  const [prefs, set] = usePrefs();
  const alerts = useAlertPermission();
  return (
    <Section id="cooking" title="Cooking">
      <div className="mb-6 max-w-xs">
        <Label htmlFor="servings" className="mb-1.5 text-lg font-bold">Usually cooking for</Label>
        <select id="servings" aria-describedby="servings-hint" value={prefs.servings} onChange={(e) => set({ servings: Number(e.target.value) })} className="h-12 w-full rounded-lg border-[2.5px] border-input bg-card px-3 text-base font-semibold text-card-foreground">
          <option value={0}>As each recipe says</option>
          {SERVINGS.map((n) => <option key={n} value={n}>{n === 1 ? '1 person' : `${n} people`}</option>)}
        </select>
      </div>
      <p id="servings-hint" className="-mt-3 mb-7 text-base text-muted-foreground">Recipes open scaled to this. Ones you have already scaled keep their number.</p>

      <Toggle label="Keep the screen on" hint="While you're in Cooking Mode. Turn it off to save battery." checked={prefs.keepAwake} onChange={(keepAwake) => set({ keepAwake })} />
      <Toggle label="Timer sound" hint="Beeps three times when a timer ends." checked={prefs.sound} onChange={(sound) => set({ sound })} />
      <Toggle label="Timer vibration" hint="On phones that can vibrate." checked={prefs.vibrate} onChange={(vibrate) => set({ vibrate })} />
      <Button variant="outline" className="mt-5 h-12 px-6" onClick={tryAlert}><BellRing aria-hidden /> Hear the timer</Button>

      <h3 id="alerts" className="mt-9 font-bold">Alerts when you switch apps</h3>
      {alerts.permission === 'granted' && <p>On. You'll get an alert when a timer ends while Sagebook is open in the background.</p>}
      {alerts.permission === 'denied' && <p>Blocked. Allow notifications for Sagebook in your browser settings to turn them on.</p>}
      {alerts.permission === 'unsupported' && <p>This browser can't show timer alerts. Finished timers still show and beep inside Sagebook.</p>}
      {alerts.permission === 'default' && (
        <>
          <p>Off. Turn them on to hear about finished timers while Sagebook is open in the background.</p>
          <Button variant="outline" className="mt-4 h-12 px-6" onClick={alerts.request}>Turn on alerts</Button>
        </>
      )}
    </Section>
  );
}

function AboutCook() {
  const [prefs, set] = usePrefs();
  return (
    <Section id="sage" title="The Sage">
      <Label htmlFor="about-cook" className="mb-1.5 text-lg font-bold">About your cooking</Label>
      <Textarea id="about-cook" rows={3} maxLength={ABOUT_MAX} aria-describedby="about-cook-hint" placeholder="e.g. vegetarian, allergic to peanuts, no very hot food" value={prefs.aboutCook} onChange={(e) => set({ aboutCook: e.target.value })} className="text-base" />
      <p id="about-cook-hint" className="mt-2 text-base text-muted-foreground">
        The Sage keeps to this in every answer. It's saved on this device as you type, and sent to Cloudflare's AI with your questions. The Sage can still get it wrong, so check for allergens yourself.
      </p>
    </Section>
  );
}

function Install() {
  const offered = useSyncExternalStore(subscribeInstall, canInstall);
  const iPhone = /iPhone|iPad/.test(navigator.userAgent);
  return (
    <Section id="install" title="Install">
      {isInstalled() ? <p>Sagebook is installed on this device.</p> : (
        <>
          <p>Put Sagebook on your home screen or desktop. It opens in its own window, like any other app.</p>
          {offered
            ? <Button variant="outline" className="mt-4 h-12 px-6" onClick={() => void install()}><Download aria-hidden /> Install Sagebook</Button>
            : <p className="mt-2 text-base text-muted-foreground">{iPhone ? 'In Safari, tap Share, then "Add to Home Screen".' : 'Open your browser\'s menu and choose "Install app" or "Add to Home screen".'}</p>}
        </>
      )}
    </Section>
  );
}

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
  const withProfile = WORLD_OPEN && !user.isAnonymous;
  const sections = [['account', 'Account'], ...(withProfile ? [['profile', 'Cook profile']] : []), ['look', 'Look'], ['cooking', 'Cooking'], ['sage', 'The Sage'], ['data', 'Your data'], ['install', 'Install'], ['about', 'About']];

  return (
    <>
      <PageTitle sticker="shaker">Settings</PageTitle>

      <nav aria-label="Settings sections" className="flex flex-wrap gap-x-3 gap-y-3 px-1 pb-2">
        {sections.map(([id, label]) => <a key={id} href={`#${id}`} className="tag inline-flex min-h-11 items-center px-4 text-base font-bold">{label}</a>)}
      </nav>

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

      {withProfile && <CookProfile uid={user.uid} />}
      <Look />
      <Cooking />
      <AboutCook />

      <Section id="data" title="Your data">
        <p>Download a copy of your cookbooks, recipes (including deleted ones) and events as a JSON file. Settings on this page stay on this device and aren't in it.</p>
        <Button variant="outline" className="mt-4 h-12 px-6" onClick={data.download} disabled={data.state === 'busy'} aria-busy={data.state === 'busy'}>Download my data</Button>
        <div role="status" aria-live="polite" className="mt-2 text-sm">
          {data.state === 'done' && <p>Downloaded your backup.{data.offline ? " Made from this device's copy — changes from other devices may be missing." : ''}</p>}
          {data.state === 'error' && <p className="text-destructive">Couldn't create your backup. Try again.</p>}
        </div>
      </Section>

      <Install />

      <Section id="about" title="About">
        <p>Sagebook, your personal cookbook. Free, with no adverts.</p>
        <p className="mt-1 text-base text-muted-foreground">This version was built on {new Date(__BUILT__).toLocaleDateString(undefined, { dateStyle: 'long' })}.</p>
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
