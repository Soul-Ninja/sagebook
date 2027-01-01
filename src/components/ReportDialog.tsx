import { Flag } from 'lucide-react';
import { useId, useState } from 'react';
import { toastCommit } from '@/components/notify';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { useUser } from '@/hooks/useAuth';
import { useOnline } from '@/hooks/useOnline';
import { sendReport } from '@/services/world';
import type { Post, ReportReason } from '@/types/recipe';

const REASONS: Record<ReportReason, string> = {
  spam: "It's spam or an advert",
  not_food: "It isn't about food",
  offensive: "It's offensive or harmful",
  copied: "It's copied from someone else",
  other: 'Something else',
};

/** Report button and form, for a recipe or for one `reply` to it. Sending again replaces the cook's earlier report on the same thing. */
export function ReportDialog({ post, reply }: { post: Post; reply?: { id: string; name: string } }) {
  const what = reply ? 'reply' : 'recipe';
  const noteId = useId();
  const user = useUser();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | ''>('');
  const [note, setNote] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'pick' | 'error'>('idle');

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state === 'busy') return;
    if (!reason) return setState('pick');
    setState('busy');
    try {
      const result = await sendReport(post.id, user.uid, reason, note.trim(), reply?.id);
      setOpen(false);
      setReason('');
      setNote('');
      setState('idle');
      toastCommit(result, 'Report sent. Thank you');
    } catch {
      setState('error');
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md font-bold underline-offset-4 hover:underline"><Flag aria-hidden className="size-4" />Report</button>
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Report this {what}</DialogTitle>
          <DialogDescription>We read every report. {reply?.name ?? post.authorName} won't be told who sent it.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <RadioGroup value={reason} onValueChange={(v) => { setReason(v as ReportReason); setState('idle'); }} aria-label="What's wrong with it?" className="gap-0">
            {(Object.keys(REASONS) as ReportReason[]).map((r) => (
              <label key={r} className="flex min-h-11 cursor-pointer items-center gap-3"><RadioGroupItem value={r} />{REASONS[r]}</label>
            ))}
          </RadioGroup>
          <div>
            <Label htmlFor={noteId} className="mb-1.5">Anything we should know? (optional)</Label>
            <Textarea id={noteId} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          {state === 'pick' && <p role="alert" className="text-sm text-destructive">Choose what's wrong with it.</p>}
          {state === 'error' && <p role="alert" className="text-sm text-destructive">Couldn't send your report. Try again.</p>}
          {!online && <p className="text-sm text-muted-foreground">Connect to the internet to send a report.</p>}
          <Button type="submit" className="h-12 w-full" disabled={!online || state === 'busy'} aria-busy={state === 'busy'}>{state === 'busy' ? 'Sending…' : 'Send report'}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
