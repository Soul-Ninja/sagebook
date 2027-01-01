import { CornerDownRight, Loader2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { CookAvatar } from '@/components/CookProfile';
import { Lettering } from '@/components/Lettering';
import { Link } from '@/components/Link';
import { toastError } from '@/components/notify';
import { ReportDialog } from '@/components/ReportDialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useUser } from '@/hooks/useAuth';
import { markRepliesSeen } from '@/hooks/useNewReplies';
import { useOnline } from '@/hooks/useOnline';
import { useProfile } from '@/hooks/useProfile';
import { useReplies } from '@/hooks/useWorld';
import { ago, thumbUrl } from '@/lib/world';
import { cn } from '@/lib/utils';
import { isMember } from '@/services/account';
import { addReply, deleteReply } from '@/services/world';
import { REPLIES_EACH, REPLY_MAX, type Post, type Reply } from '@/types/recipe';

/** What other cooks say about a shared recipe: questions, changes they made, how it came out. */
export function Replies({ post }: { post: Post }) {
  const { threads, status } = useReplies(post.id);
  const [answering, setAnswering] = useState<string | null>(null);
  const count = threads.reduce((n, t) => n + 1 + t.answers.length, 0);

  // Arriving from "Reply" on the wall: the recipe has to load before there is a place to scroll to.
  useEffect(() => {
    if (location.hash === '#replies') document.getElementById('replies')?.scrollIntoView();
  }, []);

  const user = useUser();
  const newest = Math.max(0, ...threads.flatMap((t) => [t.reply, ...t.answers]).map((r) => r.createdAt.seconds + r.createdAt.nanoseconds / 1e9));
  useEffect(() => {
    if (newest && post.authorId === user.uid) markRepliesSeen(user.uid, post.id, newest);
  }, [newest, post.authorId, post.id, user.uid]);

  return (
    <section id="replies" aria-labelledby="replies-title" className="bleed on-ink mt-20 -mb-24 scroll-mt-14 pt-14 pb-24 lg:scroll-mt-0 lg:pt-20">
      <div className="max-w-3xl">
        <h2 id="replies-title" className="display text-[clamp(3.25rem,13vw,5.5rem)]"><Lettering text="Replies" /></h2>
        <p className="mt-3 mb-7 text-lg text-muted-foreground">Cooked it? Changed it? Ask or tell {post.authorName}.</p>
        <Composer post={post} />
        {status === 'error' ? <p role="alert" className="mt-8">Couldn't load the replies. Check your connection and reload the page.</p>
          : status === 'loading' ? <p role="status" className="mt-8 inline-flex items-center gap-2 font-bold"><Loader2 aria-hidden className="size-4 animate-spin" />Loading replies</p>
            : count === 0 ? <p className="mt-8 text-lg font-semibold">No replies yet. Yours can be the first.</p>
              : (
                <ol className="mt-9 divide-y-2 divide-line border-t-2 border-line">
                  {threads.map(({ reply, answers }) => (
                    <li key={reply.id} className="py-6">
                      <ReplyLine reply={reply} post={post} onAnswer={() => setAnswering(answering === reply.id ? null : reply.id)} answering={answering === reply.id} />
                      {(answers.length > 0 || answering === reply.id) && (
                        <div className="mt-5 ml-5 space-y-5 border-l-[3px] border-sun pl-5 sm:ml-5.5 sm:pl-8">
                          {answers.length > 0 && <ol className="space-y-5">{answers.map((a) => <li key={a.id}><ReplyLine reply={a} post={post} /></li>)}</ol>}
                          {answering === reply.id && <Composer post={post} to={reply.id} onDone={() => setAnswering(null)} />}
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              )}
      </div>
    </section>
  );
}

const ACTION = 'inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md text-base font-bold underline-offset-4 hover:underline';

function ReplyLine({ reply, post, onAnswer, answering }: { reply: Reply; post: Post; onAnswer?: () => void; answering?: boolean }) {
  const user = useUser();
  const { profile, status } = useProfile(reply.authorId);
  const [sure, setSure] = useState(false);
  if (status === 'error') return <p className="text-muted-foreground">This reply was hidden.</p>; // a moderator blocked its cook
  const name = profile?.displayName ?? (status === 'loading' ? '…' : 'A cook');
  const mine = reply.authorId === user.uid;

  return (
    <article className="flex gap-3.5">
      <CookAvatar name={name} photoUrl={profile?.photoUrl && thumbUrl(profile.photoUrl, 200)} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2.5">
          <Link href={`/u/${encodeURIComponent(reply.authorId)}`} className="truncate text-lg font-bold underline-offset-4 hover:underline">{name}</Link>
          {reply.authorId === post.authorId && <span className="rounded-md bg-sun px-1.5 text-sm font-bold text-ink">Made this recipe</span>}
          <time dateTime={new Date(reply.createdAt.seconds * 1000).toISOString()} className="text-sm text-muted-foreground">{ago(reply.createdAt.seconds)}</time>
        </p>
        <p className="mt-1 text-lg leading-relaxed whitespace-pre-line wrap-anywhere">{reply.text}</p>
        <div className="flex flex-wrap gap-x-5">
          {onAnswer && <button type="button" aria-expanded={answering} onClick={onAnswer} className={cn(ACTION, 'text-sun')}><CornerDownRight aria-hidden className="size-4.5 stroke-[2.6]" />Reply</button>}
          {(mine || post.authorId === user.uid) && (
            <button
              type="button" className={cn(ACTION, sure && 'text-destructive')} onBlur={() => setSure(false)}
              onClick={() => (sure ? deleteReply(post.id, reply.id).catch(() => toastError("Couldn't delete the reply. Try again.")) : setSure(true))}
            >
              {sure ? 'Tap again to delete' : 'Delete'}
            </button>
          )}
          {!mine && <ReportDialog post={post} reply={{ id: reply.id, name }} />}
        </div>
      </div>
    </article>
  );
}

/** Writing needs a confirmed account and a cook profile, because a reply carries a name. */
function Composer({ post, to, onDone }: { post: Post; to?: string; onDone?: () => void }) {
  const user = useUser();
  const online = useOnline();
  const { profile, status } = useProfile(user.uid);
  const [text, setText] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'full' | 'error'>('idle');
  const id = `reply-${to ?? 'new'}`;
  const back = `/world/${encodeURIComponent(post.id)}`;

  if (!isMember(user)) {
    return (
      <p className="text-lg">
        {user.isAnonymous ? <>To reply, <Link href={`/signin?next=${encodeURIComponent(back)}`} className="inline-flex min-h-11 items-center font-bold text-sun underline">sign in or create an account</Link>.</>
          : <>To reply, <Link href="/settings#account" className="inline-flex min-h-11 items-center font-bold text-sun underline">confirm your email address</Link> first.</>}
      </p>
    );
  }
  if (status === 'ready' && !profile) return <p className="text-lg">To reply, <Link href="/settings#profile" className="inline-flex min-h-11 items-center font-bold text-sun underline">choose your cook name</Link> first.</p>;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const words = text.trim();
    if (!words || state === 'busy') return;
    setState('busy');
    try {
      if (!(await addReply(post.id, user.uid, words, to))) return setState('full');
      setText('');
      setState('idle');
      onDone?.();
    } catch {
      setState('error');
    }
  };
  const left = REPLY_MAX - text.length;
  return (
    <form onSubmit={send}>
      <Label htmlFor={id} className="sr-only">{to ? 'Your answer' : 'Your reply'}</Label>
      <div className="rounded-lg border-[2.5px] border-input bg-card transition-[box-shadow,border-color] focus-within:border-sun focus-within:shadow-[4px_4px_0_var(--drop)]">
        <Textarea id={id} value={text} rows={2} maxLength={REPLY_MAX} autoFocus={Boolean(to)} placeholder={to ? 'Write an answer' : 'I used jaggery instead of sugar, and…'} onChange={(e) => { setText(e.target.value); setState('idle'); }} className="max-h-60 resize-none border-0 bg-transparent px-4 pt-3 text-lg outline-none focus-visible:translate-y-0 focus-visible:shadow-none" />
        <div className="flex items-center justify-end gap-3 p-2">
          {left <= 100 && <span className="mr-auto pl-2 text-sm text-muted-foreground">{left} characters left</span>}
          {onDone && <Button type="button" variant="ghost" className="h-11" onClick={onDone}>Cancel</Button>}
          <Button type="submit" className="h-11 px-6" disabled={!text.trim() || !online || state === 'busy'} aria-busy={state === 'busy'}>{state === 'busy' ? 'Sending…' : 'Reply'}</Button>
        </div>
      </div>
      {!online && <p className="mt-2 text-muted-foreground">Connect to the internet to reply.</p>}
      {state === 'full' && <p role="alert" className="mt-2 font-semibold text-destructive">You've used your {REPLIES_EACH} replies on this recipe. Delete an old one to write another.</p>}
      {state === 'error' && <p role="alert" className="mt-2 font-semibold text-destructive">Couldn't send your reply. Try again.</p>}
    </form>
  );
}
