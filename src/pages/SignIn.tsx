import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Link } from '@/components/Link';
import { PageTitle } from '@/components/PageTitle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useUser } from '@/hooks/useAuth';
import { useOnline } from '@/hooks/useOnline';
import { navigate, useRoute } from '@/hooks/useRoute';
import { createAccount, sendReset, signInMessage, signInWithEmail, signInWithGoogle, withNewIds, type SignedIn } from '@/services/account';

type Mode = 'signin' | 'create' | 'reset';
const TITLES: Record<Mode, string> = { signin: 'Sign in', create: 'Create account', reset: 'Reset password' };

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
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const wanted = search.get('next') ?? '/';
  const next = /^\/(?!\/)/.test(wanted) ? wanted : '/'; // pages of this site only

  const show = (to: Mode) => {
    setMode(to);
    setError(null);
    setResetSent(false);
  };

  const enter = async (signIn: () => Promise<SignedIn>, welcome: string) => {
    if (busy) return;
    setBusy(true);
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
    <>
      <PageTitle sticker="shaker">{TITLES[mode]}</PageTitle>
      <div className="grid w-full max-w-lg gap-6">
        {mode !== 'reset' && (
          <>
            <p className="text-lg">{mode === 'create' ? 'Your recipes on every device, and safe if you lose this one.' : 'Open your cookbook on this device.'} Recipes you added here as a guest come with you.</p>
            <Button className="h-14 w-full text-lg" disabled={!online || busy} onClick={() => enter(signInWithGoogle, 'Signed in.')}>Continue with Google</Button>
            <p className="flex items-center gap-4 font-bold before:h-[3px] before:flex-1 before:bg-line after:h-[3px] after:flex-1 after:bg-line">or use your email</p>
          </>
        )}

        {resetSent ? (
          <p role="status" className="note p-5 text-lg" data-tone="tip">If {email.trim()} has an account, a link to choose a new password is on its way. Look in your spam folder too.</p>
        ) : (
          <form onSubmit={onSubmit} className="grid gap-5">
            <div>
              <Label htmlFor="email" className="mb-1.5 text-lg font-bold">Email</Label>
              <Input id="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 text-lg" />
            </div>
            {mode !== 'reset' && (
              <div>
                <Label htmlFor="password" className="mb-1.5 text-lg font-bold">Password</Label>
                <div className="flex gap-3">
                  <Input
                    id="password" type={shown ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === 'create' ? 'new-password' : 'current-password'} minLength={mode === 'create' ? 8 : undefined}
                    aria-describedby={mode === 'create' ? 'password-hint' : undefined} className="h-12 min-w-0 flex-1 text-lg"
                  />
                  <Button type="button" variant="outline" className="h-12 px-4" aria-pressed={shown} aria-label="Show password" onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</Button>
                </div>
                {mode === 'create' && <p id="password-hint" className="mt-2 text-base text-muted-foreground">At least 8 characters.</p>}
              </div>
            )}
            <Button type="submit" variant={mode === 'reset' ? 'default' : 'outline'} className="h-14 text-lg" disabled={!online || busy} aria-busy={busy}>
              {mode === 'reset' ? 'Send me a link' : TITLES[mode]}
            </Button>
          </form>
        )}

        <div role="status" aria-live="polite" className="empty:hidden">
          {busy && mode !== 'reset' && <p className="font-semibold">{user.isAnonymous ? 'Signing you in…' : 'Getting your cookbook ready. Keep this page open…'}</p>}
          {!online && <p className="text-muted-foreground">Connect to the internet to sign in.</p>}
        </div>
        {error && <p role="alert" className="font-semibold text-destructive">{error}</p>}

        <div className="grid justify-items-start border-t-[3px] border-line pt-4 text-lg">
          {mode === 'signin' && <Button variant="link" className="h-11 px-0 text-lg" disabled={busy} onClick={() => show('create')}>New here? Create an account</Button>}
          {mode === 'signin' && <Button variant="link" className="h-11 px-0 text-lg" disabled={busy} onClick={() => show('reset')}>Forgot your password?</Button>}
          {mode !== 'signin' && <Button variant="link" className="h-11 px-0 text-lg" disabled={busy} onClick={() => show('signin')}>{mode === 'create' ? 'Already have an account? Sign in' : 'Back to sign in'}</Button>}
          <Button asChild variant="link" className="h-11 px-0 text-lg"><Link href="/">Keep going as a guest</Link></Button>
        </div>
      </div>
    </>
  );
}
