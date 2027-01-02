import { Loader2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { CookAvatar } from '@/components/CookProfile';
import { Drips, fitWords, Lettering } from '@/components/Lettering';
import { LibraryShelf } from '@/components/LibraryShelf';
import { Link } from '@/components/Link';
import { PageTitle } from '@/components/PageTitle';
import { PostBar } from '@/components/PostActions';
import { groundOf, MetaLine, RecipeCard } from '@/components/RecipeCard';
import { SageDots } from '@/components/SageDots';
import { Sticker } from '@/components/Sticker';
import { TileGlobe } from '@/components/TileGlobe';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { feedCloths, type Cloth } from '@/data/starters';
import { useUser } from '@/hooks/useAuth';
import { useRecipes } from '@/hooks/useCookbook';
import { useLibrary } from '@/hooks/useLibrary';
import { useReplyNews } from '@/hooks/useNewReplies';
import { useOnline } from '@/hooks/useOnline';
import { useProfile } from '@/hooks/useProfile';
import { postAnchor, rememberPost, useFeed } from '@/hooks/useWorld';
import { adaptedFrom, postAsRecipe, thumbUrl } from '@/lib/world';
import { stickerFor } from '@/lib/stickers';
import { cn } from '@/lib/utils';
import type { Post } from '@/types/recipe';

const postHref = (id: string) => `/world/${encodeURIComponent(id)}`;

/** /world: recipes other cooks shared. Phones: one full-screen page per recipe that snaps; desktop: a wall of posters, the newest one twice as wide. */
export default function World() {
  const feed = useFeed();
  const cloths = feedCloths(feed.posts);

  useEffect(() => {
    document.documentElement.classList.add('world-snap');
    return () => document.documentElement.classList.remove('world-snap');
  }, []);

  return (
    <div className="bleed">
      {/* On phones the first recipe fills the screen; the nav already says where you are. */}
      <div className="bleed max-lg:sr-only"><PageTitle tone="ink" art={<TileGlobe />} intro="What other cooks are making.">World</PageTitle></div>
      <NewReplies />
      <div className="bleed lg:mx-auto lg:block! lg:w-full lg:max-w-[72rem] lg:px-8 xl:px-12">
        {feed.posts.length > 0 && (
          <ul className="bleed-phone lg:grid lg:grid-cols-2 lg:gap-7 xl:grid-cols-3">
            {feed.posts.map((p, i) => <li key={p.id} id={postAnchor(p.id)} className="world-page lg:first:col-span-2"><WorldPage post={p} cloth={cloths[i]!} eager={i === 0} lead={i === 0} /></li>)}
            {feed.status === 'ready' && feed.done && !feed.cached && <li className={cn('world-page lg:min-h-80!', REST_OF_ROW(feed.posts.length))}><YourTurn /></li>}
          </ul>
        )}
        <FeedEnd feed={feed} empty={<EmptyWorld />} skeleton={<Skeleton aria-label="Loading recipes" className="mt-6 h-[70svh] lg:mt-0" />} end={null} />
      </div>
      {(feed.done || feed.status === 'error') && <MoreToCook />}
    </div>
  );
}

/** After what cooks shared, the library: the World is never a dead end. */
function MoreToCook() {
  const { library, status } = useLibrary();
  if (status === 'error') return null;
  return <LibraryShelf id="more-to-cook" title="More to cook" href="/discover" more="Browse the library" items={status === 'ready' ? library.slice(40) : null} className="world-news py-10 lg:pt-20" />;
}

/** Which of the cook's own recipes have replies they haven't seen. Opening one takes it off. */
function NewReplies() {
  const user = useUser();
  const news = useReplyNews(user.uid);
  const { recipes } = useRecipes(user.uid);
  const found = news.flatMap((f) => recipes.filter((r) => r.id === f.id).map((r) => ({ ...f, title: r.title })));
  if (!found.length) return null;
  return (
    <section aria-labelledby="new-replies" className="world-news py-7 lg:pt-0 lg:pb-10">
      <h2 id="new-replies" className="display text-4xl">New replies</h2>
      <ul className="mt-3 flex flex-wrap gap-3">
        {found.map((f) => (
          <li key={f.id} className="max-w-full">
            <Link href={`${postHref(f.id)}#replies`} className="slab flex min-h-12 items-center gap-3 rounded-lg bg-card px-4 py-1.5 font-bold">
              <span className="min-w-0 truncate">{f.title}</span>
              <span className="shrink-0 rounded-full bg-sun px-2.5 py-0.5 text-sm font-extrabold text-ink">{f.count}<span className="sr-only"> {f.count === 1 ? 'new reply' : 'new replies'}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The lead poster takes two places, so `n` posts take n + 1; the invitation takes what is left of the last row. */
const REST_OF_ROW = (n: number) => cn((n + 1) % 2 === 0 && 'lg:col-span-2', ['xl:col-span-3', 'xl:col-span-2', 'xl:col-span-1'][(n + 1) % 3]);

/** The last place on the wall is the reader's own. */
function YourTurn() {
  return (
    <section className="@container flex h-full flex-col items-center justify-center px-5 py-10 text-center lg:rounded-xl lg:border-[3px] lg:border-dashed lg:border-border lg:p-8">
      <SageDots icon="pencil" className="size-12" />
      <h2 className="display mt-5 text-6xl lg:text-5xl"><Lettering text="Your turn" /></h2>
      <p className="mt-4 max-w-xs text-lg">Open one of your recipes and choose "Share with the world".</p>
      <Button asChild className="mt-6 h-12 px-6"><Link href="/recipes">Pick a recipe</Link></Button>
    </section>
  );
}

/** One recipe as a page: a whole poster with the title lettered across it, or its photo over a yellow slab of words. */
function WorldPage({ post, cloth, eager, lead }: { post: Post; cloth: Cloth; eager: boolean; lead: boolean }) {
  const origin = adaptedFrom(post.source);
  const photo = post.photoUrl;
  const long = post.title.length > 34;
  return (
    <article
      data-cloth={photo ? undefined : cloth}
      className={cn('poster poster-link group relative flex h-full min-h-[inherit] flex-col overflow-clip border-b-[3px] border-border lg:rounded-xl lg:border-[3px] lg:shadow-[8px_8px_0_var(--card-drop)]', photo ? 'on-sun' : groundOf(cloth))}
    >
      {photo && <img src={thumbUrl(photo, 900)} alt="" loading={eager ? 'eager' : 'lazy'} className="min-h-0 w-full flex-1 basis-64 border-b-[3px] border-border bg-muted object-cover" />}
      <div className={cn('@container relative flex flex-col px-5 py-6 sm:px-10', !photo && 'flex-1 pt-9 sm:pt-12', !lead && 'lg:px-6 lg:pt-7')}>
        <h2 style={fitWords(post.title)} className={cn('display fit relative z-[2]', photo ? '[--fit:3rem] sm:[--fit:3.75rem]' : long ? '[--fit:clamp(3rem,14.5vw,5.5rem)]' : '[--fit:clamp(4.25rem,20vw,7rem)]', lead ? 'lg:[--fit:5.5rem]' : 'lg:[--fit:3rem]')}>
          {/* The link stretches over the whole page; the author link sits above it. */}
          <Link href={postHref(post.id)} onClick={() => rememberPost(post.id)} className="after:absolute after:-inset-[50rem]"><Lettering text={post.title} /></Link>
        </h2>
        {post.riddle && <p className="mt-5 line-clamp-4 max-w-md text-xl leading-snug font-medium whitespace-pre-line italic lg:text-lg">{post.riddle}</p>}
        {!photo && <Sticker name={stickerFor(postAsRecipe(post))} className="drift pointer-events-none my-3 min-h-0 w-[62%] max-w-80 flex-1 basis-40 self-end rotate-6 [--drift:0]" />}
        <div className={cn('relative', photo ? 'mt-5' : 'mt-auto')}>
          <MetaLine recipe={postAsRecipe(post)} className="text-lg" />
          {origin && <p className="mt-1 text-sm font-semibold">Adapted from {origin.site}</p>}
          <div className={cn('mt-3 flex flex-wrap items-center justify-between gap-x-4', !lead && 'lg:flex-col lg:items-stretch')}>
            <Byline post={post} onOpen={() => rememberPost(post.id)} />
            <PostBar post={post} onLeave={() => rememberPost(post.id)} className="-mx-2.5" />
          </div>
        </div>
      </div>
    </article>
  );
}

/** Who shared it; opens their page. Takes the colour of what it sits on. */
export function Byline({ post, onOpen, className }: { post: Post; onOpen?: () => void; className?: string }) {
  return (
    <Link href={`/u/${encodeURIComponent(post.authorId)}`} onClick={onOpen} className={cn('relative z-10 inline-flex min-h-11 min-w-0 items-center gap-3 text-lg font-bold underline-offset-4 hover:underline', className)}>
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
        <PageTitle sticker="core">Cook not found</PageTitle>
        <Button asChild className="h-12 justify-self-start px-6"><Link href="/world">Go to the World</Link></Button>
      </>
    );
  }
  // Offline the profile may be missing while the recipes are saved here: they carry the name too.
  const name = profile?.displayName ?? feed.posts[0]?.authorName;
  const picture = profile?.photoUrl ?? feed.posts[0]?.authorPhoto;
  return (
    <>
      <header className="band bleed on-ink mb-24">
        <div className="relative flex flex-wrap items-center gap-x-8 gap-y-5 pt-10 pb-8 sm:pt-14">
          <CookAvatar name={name ?? ''} photoUrl={picture && thumbUrl(picture, 400)} className="size-24 -rotate-3 text-6xl shadow-[5px_5px_0_var(--sun-deep)] sm:size-36 sm:text-8xl" />
          <div className="min-w-0 flex-1 basis-64">
            <h1 tabIndex={-1} className="display text-[clamp(3rem,13vw,6.5rem)] outline-none lg:text-[clamp(4rem,7vw,6.5rem)]"><Lettering text={name ?? (status === 'loading' ? 'Loading…' : 'This cook')} /></h1>
            {profile?.bio && <p className="mt-4 max-w-xl text-lg whitespace-pre-line wrap-anywhere">{profile.bio}</p>}
          </div>
        </div>
        <Drips className="text-ink" />
      </header>
      {feed.posts.length > 0 && (
        <ul className="grid gap-x-7 gap-y-11 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-16">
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
        end={<p className="text-muted-foreground">That's everything they've shared.</p>}
        skeleton={<div aria-label="Loading recipes" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="aspect-[4/3]" />)}</div>}
      />
    </>
  );
}

function EmptyWorld() {
  return (
    <section className="sheet sheet-lift mt-8 p-7 sm:p-10 lg:mt-0">
      <Sticker name="whisk" className="w-28 sm:w-36" />
      <h2 className="display mt-5 text-5xl sm:text-6xl">No shared recipes yet</h2>
      <p className="mt-3 max-w-md text-lg">Open one of your recipes and choose "Share with the world" from its menu.</p>
      <Button asChild className="mt-6 h-12 px-6"><Link href="/recipes">Go to your recipes</Link></Button>
    </section>
  );
}

/** What follows the last loaded recipe: the next page on its way, an error, or the end. */
function FeedEnd({ feed, empty, skeleton, end }: { feed: ReturnType<typeof useFeed>; empty: React.ReactNode; skeleton: React.ReactNode; end: React.ReactNode }) {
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
    <div ref={sentinel} className={cn(!none && 'px-1 has-[>*]:py-12')}>
      {feed.status === 'error' ? (
        <div role="alert">
          <p>{none ? "Couldn't load shared recipes." : "Couldn't load more recipes."} Check your connection.</p>
          <Button variant="outline" className="mt-3 h-11" onClick={feed.more}>Try again</Button>
        </div>
      ) : feed.status === 'loading' || !feed.done ? (
        none ? skeleton : <p role="status" className="inline-flex items-center gap-2 font-bold"><Loader2 aria-hidden className="size-4 animate-spin" />Loading more recipes</p>
      ) : feed.cached ? (
        <div role="status">
          <p>{none ? 'Nothing is saved on this device yet.' : "That's everything saved on this device."}{online ? '' : ' Connect to the internet to see more.'}</p>
          {online && refresh}
        </div>
      ) : none ? empty : end}
    </div>
  );
}
