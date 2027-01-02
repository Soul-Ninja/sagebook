import { Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Link } from '@/components/Link';
import { PageTitle } from '@/components/PageTitle';
import { TileKitchen } from '@/components/TileKitchen';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useUser } from '@/hooks/useAuth';
import { useOnline } from '@/hooks/useOnline';
import { navigate, useRoute } from '@/hooks/useRoute';
import { createAccount, sendReset, signInMessage, signInWithEmail, signInWithGoogle, withNewIds, type SignedIn } from '@/services/account';
import { cn } from '@/lib/utils';

type Mode = 'signin' | 'create' | 'reset';
const NAMES = { signin: 'Sign in', create: 'Create account' } as const;

/** /signin: Google or email. `?next=` is the page to return to. */
export default function SignIn() {
  const user = useUser();
  const online = useOnline();
  const { search } = useRoute();
  const [mode, setMode] = useState<Mode>(search.has('new') ? 'create' : 'signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const wanted = search.get('next') ?? '/recipes';
  const next = /^\/(?!\/)/.test(wanted) ? wanted : '/recipes'; // pages of this site only

  const show = (to: Mode) => {
    setMode(to);
    setError(null);
    setResetSent(false);
  };

  const enter = async (signIn: () => Promise<SignedIn>, welcome: string) => {
    if (busy) return;
    setBusy(true);
    setSent((n) => n + 1);
    setError(null);
    try {
      const { moved, ids } = await signIn();
      navigate(withNewIds(next, ids), { replace: true });
      toast(moved === null
        ? 'Signed in. Your guest recipes are still on this device and will follow when the connection is back.'
        : moved ? `Signed in. ${moved} guest ${moved === 1 ? 'recipe' : 'recipes'} moved into your account.` : welcome);
    } catch (e) {
      setError(signInMessage(e));
      setBusy(false);
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    if (mode === 'signin') return enter(() => signInWithEmail(address, password), 'Signed in.');
    if (mode === 'create') return enter(() => createAccount(address, password), 'Account created. We sent you an email: open its link to confirm your address.');
    setBusy(true);
    setError(null);
    try {
      await sendReset(address);
      setResetSent(true);
    } catch (e) {
      setError(signInMessage(e));
    } finally {
      setBusy(false);
    }
  };

  // `busy`: the login is through, and the guest's recipes are still being moved.
  if (!user.isAnonymous && !busy) {
    return (
      <>
        <PageTitle sticker="shaker">Signed in</PageTitle>
        <p className="text-lg">You're signed in as {user.email ?? user.displayName}.</p>
        <Button asChild className="mt-5 h-12 justify-self-start px-6"><Link href={next}>Continue</Link></Button>
      </>
    );
  }

  return (
    <div className="bleed pb-14 lg:min-h-dvh lg:pb-32">
      <PageTitle>{mode === 'reset' ? 'New password' : 'Come on in'}</PageTitle>
      <TileKitchen lively busy={busy} sent={sent} workId="sign-in" />

      <div id="sign-in" className="relative z-20 mx-auto -mt-8 w-full max-w-md lg:-mt-12">
        <div className="sheet sheet-lift overflow-clip">
          {mode !== 'reset' && (
            <div role="group" aria-label="New or returning" className="on-ink grid grid-cols-2 border-b-[2.5px] border-ink">
              {(['signin', 'create'] as const).map((m) => (
                <button
                  key={m} type="button" aria-pressed={mode === m} disabled={busy} onClick={() => show(m)}
                  className={cn('min-h-14 cursor-pointer px-2 text-lg font-bold -outline-offset-6 transition-colors', mode === m ? 'bg-sun text-ink outline-ink' : 'hover:text-sun')}
                >
                  {NAMES[m]}
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-5 p-5 sm:p-7">
            {mode !== 'reset' && (
              <>
                <Button variant="outline" className="h-14 w-full gap-3 text-lg" disabled={!online || busy} onClick={() => enter(signInWithGoogle, 'Signed in.')}><GoogleMark />Continue with Google</Button>
                <p className="flex items-center gap-3 text-base text-muted-foreground before:h-[2.5px] before:flex-1 before:bg-line after:h-[2.5px] after:flex-1 after:bg-line">or with email</p>
              </>
            )}

            {resetSent ? (
              <p role="status" className="note p-5 text-lg" data-tone="tip">If {email.trim()} has an account, a link to choose a new password is on its way. Look in your spam folder too.</p>
            ) : (
              <form onSubmit={onSubmit} className="grid gap-5">
                <div>
                  <Label htmlFor="email" className="mb-1.5 text-base font-bold">Email</Label>
                  <Input id="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} className="h-13 text-lg" />
                </div>
                {mode !== 'reset' && (
                  <div>
                    <Label htmlFor="password" className="mb-1.5 text-base font-bold">Password</Label>
                    <div className="relative">
                      <Input
                        id="password" type={shown ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)}
                        autoComplete={mode === 'create' ? 'new-password' : 'current-password'} minLength={mode === 'create' ? 8 : undefined}
                        aria-describedby={mode === 'create' ? 'password-hint' : undefined} className="h-13 pr-14 text-lg"
                      />
                      <button type="button" aria-pressed={shown} aria-label="Show password" onClick={() => setShown(!shown)} className="absolute inset-y-0 right-0 flex w-13 cursor-pointer items-center justify-center rounded-lg -outline-offset-4">
                        {shown ? <EyeOff aria-hidden className="size-5.5 stroke-[2.4]" /> : <Eye aria-hidden className="size-5.5 stroke-[2.4]" />}
                      </button>
                    </div>
                    {mode === 'create'
                      ? <p id="password-hint" className="mt-2 text-base text-muted-foreground">At least 8 characters.</p>
                      : <Button type="button" variant="link" className="-mb-3 h-11 px-0 text-base font-normal" disabled={busy} onClick={() => show('reset')}>Forgot password?</Button>}
                  </div>
                )}
                <Button type="submit" className="h-14 text-lg" disabled={!online || busy} aria-busy={busy}>{mode === 'reset' ? 'Send me a link' : NAMES[mode]}</Button>
              </form>
            )}

            <div role="status" aria-live="polite" className="empty:hidden">
              {busy && mode !== 'reset' && <p className="font-semibold">{user.isAnonymous ? 'Signing you in…' : 'Getting your cookbook ready. Keep this page open…'}</p>}
              {!online && <p className="text-muted-foreground">Connect to the internet to sign in.</p>}
            </div>
            {error && <p role="alert" className="font-semibold text-destructive">{error}</p>}
            {mode === 'reset' && <Button variant="link" className="h-11 justify-self-start px-0" disabled={busy} onClick={() => show('signin')}>Back to sign in</Button>}
          </div>
        </div>
        {mode !== 'reset' && (
          <div className="mt-6 grid justify-items-center gap-1 text-center">
            <p>Recipes you added as a guest come with you.</p>
            <Button asChild variant="link" className="h-11"><Link href="/recipes">Keep going as a guest</Link></Button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Google's own mark in its own colours, which its sign-in rules ask for; the one place another hue appears. */
const GoogleMark = () => (
  <svg aria-hidden viewBox="0 0 48 48" className="size-6!">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);
