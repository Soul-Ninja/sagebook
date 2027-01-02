import { BookmarkCheck, BookmarkPlus, ChevronDown, Heart, MessageCircle, Share2 } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { toast } from 'sonner';
import { Link } from '@/components/Link';
import { toastCommit, toastError } from '@/components/notify';
import { ReportDialog } from '@/components/ReportDialog';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useUser } from '@/hooks/useAuth';
import { useRecipes } from '@/hooks/useCookbook';
import { useProfile } from '@/hooks/useProfile';
import { navigate } from '@/hooks/useRoute';
import { usePostCounts } from '@/hooks/useWorld';
import { cn } from '@/lib/utils';
import { isMember } from '@/services/account';
import type { CommitResult } from '@/services/recipes';
import { saveCopy, setLiked } from '@/services/world';
import type { Cookbook, Post, Recipe } from '@/types/recipe';

const people = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** Copies a shared recipe into one of the cook's cookbooks; once saved, leads to that copy instead. */
export function SaveCopyButton({ post, cookbooks, className }: { post: Post; cookbooks: Cookbook[]; className?: string }) {
  const user = useUser();
  return <SaveButton title={post.title} cookbooks={cookbooks} isCopy={(r) => r.forkedFrom?.recipeId === post.id} save={(to) => saveCopy(post, user.uid, to)} className={className} />;
}

/** Saves somebody else's recipe as the cook's own. `isCopy` recognises one that was saved before. */
export function SaveButton({ title, cookbooks, isCopy, save, className }: { title: string; cookbooks: Cookbook[]; isCopy: (r: Recipe) => boolean; save: (cookbookId: string) => Promise<{ id: string; result: CommitResult }>; className?: string }) {
  const user = useUser();
  const { recipes, status } = useRecipes(user.uid);
  const [saving, setSaving] = useState(false);
  const copy = recipes.find((r) => !r.deleted && isCopy(r));

  const onSave = async (to: Cookbook) => {
    setSaving(true);
    try {
      const { id, result } = await save(to.id);
      navigate(`/r/${encodeURIComponent(id)}`);
      toastCommit(result, `Saved "${title}" to ${to.title}`);
    } catch {
      toastError(`Couldn't save "${title}". Try again.`);
      setSaving(false);
    }
  };

  if (copy && !saving) {
    return (
      <Button asChild variant="outline" className={className}>
        <Link href={`/r/${encodeURIComponent(copy.id)}`}><BookmarkCheck aria-hidden className="size-5!" />Saved. Open your copy</Link>
      </Button>
    );
  }
  const face = <><BookmarkPlus aria-hidden className="size-5!" />{saving ? 'Saving…' : 'Save to my recipes'}</>;
  const disabled = saving || status === 'loading' || cookbooks.length === 0;
  if (cookbooks.length <= 1) {
    return <Button variant="outline" className={className} disabled={disabled} aria-busy={saving} onClick={() => onSave(cookbooks[0]!)}>{face}</Button>;
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className={className} disabled={disabled} aria-busy={saving}>{face}<ChevronDown aria-hidden /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-w-72 min-w-56">
        <DropdownMenuLabel>Save to</DropdownMenuLabel>
        {cookbooks.map((c) => <DropdownMenuItem key={c.id} onSelect={() => onSave(c)}><span className="truncate">{c.title}</span></DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const ACTION = 'relative z-10 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-lg font-bold outline-offset-[-2px] transition-colors duration-150 hover:bg-foreground hover:text-background';

/**
 * Like, reply and share, with their counts; on the wall and on the recipe itself. Takes the colours of the poster it is on.
 * shortcut: four small reads for every poster that loads; keep the counts on the post once Spark's 50,000 a day get close.
 */
export function PostBar({ post, onLeave, full = false, className }: { post: Post; onLeave?: () => void; /** On the recipe itself: also how many saved it, and Report. */ full?: boolean; className?: string }) {
  const user = useUser();
  const { liked, likes, saves, replies } = usePostCounts(post.id, user.uid);
  const [bursts, setBursts] = useState(0);
  const isAuthor = post.authorId === user.uid;
  const here = `/world/${encodeURIComponent(post.id)}`;

  const onLike = () => {
    if (!isMember(user)) {
      onLeave?.();
      return void toast(user.isAnonymous ? 'Liking needs an account.' : 'Confirm your email to like recipes.', { action: { label: user.isAnonymous ? 'Sign in' : 'My account', onClick: () => navigate(user.isAnonymous ? `/signin?next=${here}` : '/settings#account') } });
    }
    if (!liked) setBursts((n) => n + 1);
    // The heart answers at once from the local write, and goes back by itself if the server refuses it.
    setLiked(post.id, user.uid, !liked).catch(() => toastError(liked ? "Couldn't remove your like. Try again." : "Couldn't like this recipe. Try again."));
  };

  return (
    <div className={cn('flex flex-wrap items-center gap-x-1', className)}>
      {isAuthor ? (
        <span className="inline-flex min-h-12 items-center gap-2 px-2.5 text-lg font-bold"><Heart aria-hidden className="size-6 stroke-[2.6]" />{likes ?? 0}<span className="sr-only"> {likes === 1 ? 'like' : 'likes'}</span></span>
      ) : (
        <button type="button" aria-pressed={liked} aria-label={`Like ${post.title}`} onClick={onLike} className={ACTION}>
          <span className="relative">
            <Heart aria-hidden className={cn('size-6 stroke-[2.6] transition-[scale] duration-200 ease-[cubic-bezier(0.2,1.8,0.4,1)]', liked && 'scale-115 fill-current')} />
            {bursts > 0 && <span key={bursts} aria-hidden className="burst">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</span>}
          </span>
          <span aria-live="polite">{likes || ''}{likes ? <span className="sr-only"> {likes === 1 ? 'like' : 'likes'}</span> : 'Like'}</span>
        </button>
      )}
      <Link href={`${here}#replies`} onClick={onLeave} className={ACTION}>
        <MessageCircle aria-hidden className="size-6 stroke-[2.6]" />{replies || ''}{replies ? <span className="sr-only"> {replies === 1 ? 'reply' : 'replies'}</span> : 'Reply'}<span className="sr-only"> to {post.title}</span>
      </Link>
      <button type="button" aria-label={`Share ${post.title}`} onClick={() => void share(post)} className={ACTION}><Share2 aria-hidden className="size-5.5 stroke-[2.6]" /><span className={full ? undefined : 'max-xl:sr-only'}>Share</span></button>
      {full && saves !== null && saves > 0 && <span className="px-2.5">Saved by {people(saves, 'cook', 'cooks')}</span>}
      {full && !isAuthor && <span className="px-2.5"><ReportDialog post={post} /></span>}
    </div>
  );
}

/** The device's own share sheet where there is one, or else the link on the clipboard. */
async function share(post: Post) {
  const url = `${location.origin}/world/${encodeURIComponent(post.id)}`;
  try {
    if (navigator.share) return await navigator.share({ title: post.title, text: `${post.title} by ${post.authorName}`, url });
    await navigator.clipboard.writeText(url);
    toast('Link copied. Paste it anywhere.');
  } catch (e) {
    if ((e as Error).name !== 'AbortError') toastError("Couldn't share the link. Copy it from the address bar.");
  }
}

/** "Based on …" for a recipe saved from another cook. Shown on the copy, and on it again if it is shared. */
export function ForkCredit({ from, className }: { from: NonNullable<Recipe['forkedFrom']>; className?: string }) {
  const { profile } = useProfile(from.authorId);
  return (
    <p className={className}>
      Based on <Link href={`/world/${encodeURIComponent(from.recipeId)}`} className="underline wrap-anywhere">{profile ? `a recipe by ${profile.displayName}` : "another cook's recipe"}</Link>
    </p>
  );
}
