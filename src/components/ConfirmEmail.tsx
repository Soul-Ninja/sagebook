import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useUser } from '@/hooks/useAuth';
import { checkConfirmed, sendConfirmation, signInMessage } from '@/services/account';

/** For an account whose email isn't confirmed yet. Looks again by itself when the cook comes back from their inbox. */
export function ConfirmEmail() {
  const user = useUser();
  const [note, setNote] = useState('');
  useEffect(() => {
    const look = () => void checkConfirmed(user).catch(() => {}); // offline: the button says so
    addEventListener('focus', look);
    return () => removeEventListener('focus', look);
  }, [user]);

  const run = async (what: () => Promise<string>) => {
    setNote('');
    try {
      setNote(await what());
    } catch (e) {
      setNote(signInMessage(e) ?? '');
    }
  };

  return (
    <div className="note mt-5 p-5" data-tone="tip">
      <p className="font-bold">Confirm your email</p>
      <p>Open the link we sent to <span className="wrap-anywhere">{user.email}</span>. Until then you can cook and save as usual, but not share or like recipes, and the Sage answers as many questions as for a guest. Look in your spam folder too.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="outline" className="h-11" onClick={() => run(async () => ((await checkConfirmed(user)) ? 'Confirmed. Thank you.' : 'Not confirmed yet. Open the link in the email first.'))}>I've confirmed it</Button>
        <Button variant="ghost" className="h-11" onClick={() => run(async () => { await sendConfirmation(user); return 'Sent again.'; })}>Send it again</Button>
      </div>
      <p role="status" className="mt-2 font-semibold empty:hidden">{note}</p>
    </div>
  );
}
