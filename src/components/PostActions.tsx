import { BookmarkCheck, BookmarkPlus, ChevronDown, Heart } from 'lucide-react';
import { useState } from 'react';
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
import { saveCopy, setLiked } from '@/services/world';
import type { Cookbook, Post, Recipe } from '@/types/recipe';

const people = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** Copies a shared recipe into one of the cook's cookbooks; once saved, leads to that copy instead. */
export function SaveCopyButton({ post, cookbooks, className }: { post: Post; cookbooks: Cookbook[]; className?: string }) {
  const user = useUser();
  const { recipes, status } = useRecipes(user.uid);
  const [saving, setSaving] = useState(false);
  const copy = recipes.find((r) => r.forkedFrom?.recipeId === post.id && !r.deleted);

  const onSave = async (to: Cookbook) => {
    setSaving(true);
    try {
      const { id, result } = await saveCopy(post, user.uid, to.id);
      navigate(`/r/${encodeURIComponent(id)}`);
      toastCommit(result, `Saved "${post.title}" to ${to.title}`);
    } catch {
      toastError(`Couldn't save "${post.title}". Try again.`);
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
  const face = <><BookmarkPlus aria-hidden className="size-5!" />{saving ? 'Saving…' : 'Save to my cookbook'}</>;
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

/** Heart, counts and Report. Authors see the counts only; a guest who taps the heart is told how to like. */
export function LikeBar({ post }: { post: Post }) {
  const user = useUser();
  const { liked, likes, saves } = usePostCounts(post.id, user.uid);
  const [guestNote, setGuestNote] = useState(false);
  const isAuthor = post.authorId === user.uid;

  const onToggle = () => {
    if (!isMember(user)) return setGuestNote(true);
    // The heart answers at once from the local write, and goes back by itself if the server refuses it.
    setLiked(post.id, user.uid, !liked).catch(() => toastError(liked ? "Couldn't remove your like. Try again." : "Couldn't like this recipe. Try again."));
  };

  return (
    <div className="mt-4">
      <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1">
        {isAuthor ? (
          likes !== null && <span className="inline-flex items-center gap-2 font-semibold"><Heart aria-hidden className="size-5" />{people(likes, 'like', 'likes')}</span>
        ) : (
          <button type="button" aria-pressed={liked} onClick={onToggle} className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-md px-2 font-bold underline-offset-4 hover:underline">
            <Heart aria-hidden className={cn('size-6 stroke-[2.6] transition-[scale] duration-200 ease-[cubic-bezier(0.2,1.8,0.4,1)]', liked && 'scale-115 fill-current')} />
            {liked ? 'Liked' : 'Like'}
            {likes !== null && likes > 0 && <span className="font-normal" aria-live="polite">{people(likes, 'like', 'likes')}</span>}
          </button>
        )}
        {saves !== null && saves > 0 && <span>Saved by {people(saves, 'cook', 'cooks')}</span>}
        {!isAuthor && <ReportDialog post={post} />}
      </div>
      {guestNote && <p role="status" className="text-sm">{user.isAnonymous ? <>Liking needs an account. <Link href={`/signin?next=/world/${encodeURIComponent(post.id)}`} className="inline-flex min-h-11 items-center underline">Sign in or create one</Link></> : <>Confirm your email to like recipes. <Link href="/settings" className="inline-flex min-h-11 items-center underline">Go to your account</Link></>}</p>}
    </div>
  );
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
