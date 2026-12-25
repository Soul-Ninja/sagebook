import { ArrowRight, Loader2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { CookAvatar } from '@/components/CookProfile';
import { Link } from '@/components/Link';
import { PageTitle } from '@/components/PageTitle';
import { MetaLine, RecipeCard } from '@/components/RecipeCard';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { feedCloths, type Cloth } from '@/data/starters';
import { useOnline } from '@/hooks/useOnline';
import { useProfile } from '@/hooks/useProfile';
import { postAnchor, rememberPost, useFeed } from '@/hooks/useWorld';
import { adaptedFrom, postAsRecipe, thumbUrl } from '@/lib/world';
import { cn } from '@/lib/utils';
import type { Post } from '@/types/recipe';

const postHref = (id: string) => `/world/${encodeURIComponent(id)}`;

/** /world: recipes other cooks shared. Phones: one full-screen page per recipe that snaps; desktop: a centred column. */
export default function World() {
  const feed = useFeed();
  const cloths = feedCloths(feed.posts);

  useEffect(() => {
    document.documentElement.classList.add('world-snap');
    return () => document.documentElement.classList.remove('world-snap');
  }, []);

  return (
    <div className="lg:mx-auto lg:max-w-2xl">
      {/* On phones the first recipe fills the screen; the nav already says where you are. */}
      <div className="sr-only lg:not-sr-only"><PageTitle>World</PageTitle></div>
      {feed.posts.length > 0 && (
        <ul className="-mx-4 -mt-5 sm:-mx-8 lg:mx-0 lg:mt-0 lg:space-y-10">
          {feed.posts.map((p, i) => <li key={p.id} id={postAnchor(p.id)} className="world-page"><WorldPage post={p} cloth={cloths[i]!} eager={i === 0} /></li>)}
        </ul>
      )}
      <FeedEnd feed={feed} empty={<EmptyWorld />} skeleton={<Skeleton aria-label="Loading recipes" className="h-[70svh] rounded-lg" />} />
    </div>
  );
}

/** One recipe as a page: a photo over its words, or a whole page of bookcloth with the title set on it. */
function WorldPage({ post, cloth, eager }: { post: Post; cloth: Cloth; eager: boolean }) {
  const origin = adaptedFrom(post.source);
  const photo = post.photoUrl;
  return (
    <article data-cloth={photo ? undefined : cloth} className={cn('group relative flex h-full min-h-[inherit] flex-col lg:overflow-hidden lg:rounded-lg', photo ? 'border-b bg-card lg:border' : 'jacket')}>
      {photo && <img src={thumbUrl(photo, 900)} alt="" loading={eager ? 'eager' : 'lazy'} className="min-h-0 w-full flex-1 basis-64 bg-muted object-cover" />}
      <div className={cn('flex flex-col px-5 py-6 sm:px-8', !photo && 'flex-1 pt-10 lg:pt-12')}>
        <h2 className={cn('font-heading tracking-tight wrap-anywhere', photo || post.title.length > 40 ? 'text-4xl sm:text-5xl' : 'text-[3.25rem] sm:text-6xl', 'leading-[1.04] sm:leading-[1.04]')}>
          {/* The link stretches over the whole page; the author link sits above it. */}
          <Link href={postHref(post.id)} onClick={() => rememberPost(post.id)} className="decoration-1 group-hover:underline after:absolute after:inset-0">{post.title}</Link>
        </h2>
        {post.riddle && <p className={cn('mt-4 line-clamp-4 max-w-xl text-lg leading-relaxed whitespace-pre-line italic', photo ? 'text-muted-foreground' : 'opacity-90')}>{post.riddle}</p>}
        <div className={cn('mt-5', !photo && 'mt-auto pt-8')}>
          <MetaLine recipe={postAsRecipe(post)} className={cn('text-base', !photo && 'text-current')} />
          {origin && <p className="mt-1 text-sm">Adapted from {origin.site}</p>}
          <div className="mt-4 flex items-center justify-between gap-4">
            <Byline post={post} onOpen={() => rememberPost(post.id)} />
            <ArrowRight aria-hidden className="size-6 shrink-0 transition-transform group-hover:translate-x-1" />
          </div>
        </div>
      </div>
    </article>
  );
}

/** Who shared it; opens their page. Takes the colour of what it sits on. */
export function Byline({ post, onOpen, className }: { post: Post; onOpen?: () => void; className?: string }) {
  return (
    <Link href={`/u/${encodeURIComponent(post.authorId)}`} onClick={onOpen} className={cn('relative z-10 inline-flex min-h-11 min-w-0 items-center gap-3 font-semibold underline-offset-4 hover:underline', className)}>
      <CookAvatar name={post.authorName} photoUrl={post.authorPhoto && thumbUrl(post.authorPhoto, 200)} />
      <span className="min-w-0 truncate"><span className="sr-only">Shared by </span>{post.authorName}</span>
    </Link>
  );
}

/** /u/:uid: one cook and everything they have shared. */
export function CookPage({ uid }: { uid: string }) {
  const { profile, status } = useProfile(uid);
  const feed = useFeed(uid);
  const cloths = feedCloths(feed.posts);

  // 'error' = the rules refused it: a moderator blocked this cook.
  if (status === 'error' || (status === 'ready' && !profile)) {
    return (
      <>
        <PageTitle>Cook not found</PageTitle>
        <Link href="/world" className="inline-flex min-h-11 items-center underline underline-offset-4">Go to the World</Link>
      </>
    );
  }
  // Offline the profile may be missing while the recipes are saved here: they carry the name too.
  const name = profile?.displayName ?? feed.posts[0]?.authorName;
  const picture = profile?.photoUrl ?? feed.posts[0]?.authorPhoto;
  return (
    <>
      <div className="mb-8 flex items-start gap-4 border-b pb-8 sm:gap-6">
        <CookAvatar name={name ?? ''} photoUrl={picture && thumbUrl(picture, 200)} className="size-16 text-3xl sm:size-24 sm:text-5xl" />
        <div className="min-w-0">
          <h1 tabIndex={-1} className="font-heading text-3xl leading-tight tracking-tight wrap-anywhere outline-none sm:text-4xl">{name ?? (status === 'loading' ? 'Loading…' : 'This cook')}</h1>
          {profile?.bio && <p className="mt-2 max-w-xl whitespace-pre-line text-muted-foreground wrap-anywhere">{profile.bio}</p>}
        </div>
      </div>
      {feed.posts.length > 0 && (
        <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-14">
          {feed.posts.map((p, i) => (
            <li key={p.id} id={postAnchor(p.id)} className="scroll-mt-20" onClickCapture={() => rememberPost(p.id)}>
              <RecipeCard recipe={postAsRecipe({ ...p, photoUrl: p.photoUrl && thumbUrl(p.photoUrl, 900) })} cloth={cloths[i]} href={postHref(p.id)} />
            </li>
          ))}
        </ul>
      )}
      <FeedEnd
        feed={feed}
        empty={<p className="text-muted-foreground">No shared recipes right now.</p>}
        skeleton={<div aria-label="Loading recipes" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="aspect-[4/3] rounded-lg" />)}</div>}
      />
    </>
  );
}

function EmptyWorld() {
  return (
    <section className="rounded-lg border bg-card px-5 py-10 text-center">
      <h2 className="font-heading text-3xl">No shared recipes yet</h2>
      <p className="mt-1 text-muted-foreground">Open one of your recipes and choose "Share with the world" from its menu.</p>
      <Button asChild className="mt-4 h-11"><Link href="/">Go to your cookbook</Link></Button>
    </section>
  );
}

/** What follows the last loaded recipe: the next page on its way, an error, or the end. */
function FeedEnd({ feed, empty, skeleton }: { feed: ReturnType<typeof useFeed>; empty: React.ReactNode; skeleton: React.ReactNode }) {
  const online = useOnline();
  const sentinel = useRef<HTMLDivElement>(null);
  const waiting = feed.status === 'ready' && !feed.done;
  const more = useRef(feed.more);
  more.current = feed.more;

  // Fetches the next page about a screen and a half before the reader reaches the end. Observing again
  // after each page keeps it going when a page was too short to push the end out of range.
  useEffect(() => {
    if (!waiting || !sentinel.current) return;
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && more.current(), { rootMargin: '0px 0px 150% 0px' });
    io.observe(sentinel.current);
    return () => io.disconnect();
  }, [waiting, feed.pages]);

  const none = feed.posts.length === 0;
  const refresh = <Button variant="outline" className="mt-3 h-11" onClick={() => { feed.refresh(); scrollTo(0, 0); }}>Load the latest</Button>;
  return (
    <div ref={sentinel} className={cn(!none && 'py-10 text-center')}>
      {feed.status === 'error' ? (
        <div role="alert">
          <p>{none ? "Couldn't load shared recipes." : "Couldn't load more recipes."} Check your connection.</p>
          <Button variant="outline" className="mt-3 h-11" onClick={feed.more}>Try again</Button>
        </div>
      ) : feed.status === 'loading' || !feed.done ? (
        none ? skeleton : <p role="status" className="inline-flex items-center gap-2 text-muted-foreground"><Loader2 aria-hidden className="size-4 animate-spin" />Loading more recipes</p>
      ) : feed.cached ? (
        <div role="status">
          <p>{none ? 'Nothing is saved on this device yet.' : "That's everything saved on this device."}{online ? '' : ' Connect to the internet to see more.'}</p>
          {online && refresh}
        </div>
      ) : none ? empty : (
        <p className="text-muted-foreground">You've reached the end of the world for now.</p>
      )}
    </div>
  );
}
