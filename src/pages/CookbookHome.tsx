import { MoreVertical, Plus, Search } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Drips, Lettering } from '@/components/Lettering';
import { Link } from '@/components/Link';
import { toastCommit, toastError } from '@/components/notify';
import { RecipeCard } from '@/components/RecipeCard';
import { Sticker } from '@/components/Sticker';
import { feedCloths, STARTERS } from '@/data/starters';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useClaimNudge } from '@/hooks/useAccount';
import { useUser } from '@/hooks/useAuth';
import { useRecipes } from '@/hooks/useCookbook';
import { useCookbooks } from '@/hooks/useCookbooks';
import { navigate, useRoute } from '@/hooks/useRoute';
import { emptyKind, visibleRecipes } from '@/lib/home';
import type { StickerName } from '@/lib/stickers';
import { cn } from '@/lib/utils';
import { createCookbook, deleteCookbook, renameCookbook } from '@/services/recipes';
import type { Cookbook } from '@/types/recipe';

const CHIP = 'tag inline-flex min-h-11 shrink-0 items-center px-4 font-bold data-[on=true]:text-background';
const WALL = 'grid gap-x-7 gap-y-11 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-16';
/** The middle column hangs lower, so the wall reads as pasted up rather than filed. */
const stagger = (i: number) => (i % 3 === 1 ? 'lg:translate-y-10' : '');

/** Nothing to show here, and what to do about it. */
function Blank({ sticker, title, children }: { sticker: StickerName; title: string; children: ReactNode }) {
  return (
    <section className="sheet flex flex-col items-start gap-6 p-6 sm:flex-row sm:items-center sm:gap-10 sm:p-10">
      <Sticker name={sticker} className="w-28 -rotate-6 sm:w-40" />
      <div className="min-w-0">
        <h2 className="display text-4xl wrap-anywhere sm:text-5xl">{title}</h2>
        <div className="mt-5 flex flex-wrap gap-3">{children}</div>
      </div>
    </section>
  );
}

export default function CookbookHome() {
  const user = useUser();
  const { search } = useRoute();
  const cookbookId = search.get('cookbook');
  const { recipes, status, retry } = useRecipes(user.uid);
  const { cookbooks } = useCookbooks(user.uid);
  const nudge = useClaimNudge(user);
  const [query, setQuery] = useState('');
  const [quick, setQuick] = useState(false);
  const [makeAhead, setMakeAhead] = useState(false);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const filters = { query, cookbookId, quick, makeAhead };
  const visible = visibleRecipes(recipes, filters);
  // The Sagebook kitchen's starter recipes follow the cook's own, under the same search and filters.
  const starters = cookbookId ? [] : visibleRecipes(STARTERS, filters);
  const cloths = feedCloths(visible);
  const starterCloths = feedCloths(starters);
  const scope = cookbooks.find((c) => c.id === cookbookId);
  const titleOf = (id: string) => cookbooks.find((c) => c.id === id)?.title ?? '';
  const newHref = cookbookId ? `/new?cookbook=${encodeURIComponent(cookbookId)}` : '/new';
  // Only an empty cookbook (no live or deleted recipes) that isn't the last one can be deleted.
  const scopeHasRecipes = recipes.some((r) => r.cookbookId === cookbookId);
  const deleteBlocked = scopeHasRecipes ? 'Move its recipes to another cookbook first.' : cookbooks.length <= 1 ? "You can't delete your only cookbook." : null;

  const onCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const title = String(new FormData(e.currentTarget).get('title') ?? '').trim();
    if (!title) return;
    try {
      toastCommit(await createCookbook(user.uid, title), `Created cookbook "${title}"`);
      setCreating(false);
    } catch {
      toastError(`Couldn't create "${title}". Try again.`);
    }
  };

  const onRename = async (e: FormEvent<HTMLFormElement>, cb: Cookbook) => {
    e.preventDefault();
    const title = String(new FormData(e.currentTarget).get('title') ?? '').trim();
    if (!title) return;
    try {
      toastCommit(await renameCookbook(cb.id, title), `Renamed to "${title}"`);
      setRenaming(false);
    } catch {
      toastError("Couldn't rename the cookbook. Try again.");
    }
  };

  const onDelete = async (cb: Cookbook) => {
    try {
      const result = await deleteCookbook(cb.id);
      navigate('/', { replace: true });
      toastCommit(result, `Deleted cookbook "${cb.title}"`);
    } catch {
      toastError(`Couldn't delete "${cb.title}". Try again.`);
    }
  };

  const empty = visible.length ? null : emptyKind(recipes, filters);

  const firstVisit = empty === 'never';
  const heading = firstVisit ? 'Scale it. Cook it. Own it.' : scope ? scope.title : 'All recipes';

  return (
    <>
      {/* The yellow field: the page name as big as the wall allows, then find or add a recipe. */}
      <header className="band bleed on-sun mb-24">
        <div className="relative z-20 pt-8 pb-8 sm:pt-12">
          <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-[46%] max-sm:hidden">
            <Sticker name="pot" className="drift absolute top-6 right-[4%] w-[38%] max-w-52 rotate-8 [--drift:-4rem]" />
            <Sticker name="chilli" className="drift absolute top-[44%] right-[44%] hidden w-[24%] max-w-32 -rotate-12 lg:block [--drift:-1.5rem] [--drift-turn:-14deg] lg:right-[38%]" />
            <Sticker name="lemon" className="drift absolute top-[52%] right-0 w-[22%] max-w-28 rotate-12 [--drift:-2.5rem]" />
          </div>
          {!firstVisit && <Sticker name="pot" className="drift absolute top-5 right-0 w-24 rotate-8 sm:hidden" />}

          <h1 tabIndex={-1} className={cn('display relative outline-none', heading.length <= 12 ? 'max-w-[6ch] text-[clamp(4rem,22vw,8rem)] lg:text-[clamp(7rem,13vw,12rem)]' : firstVisit ? 'max-w-[10ch] text-[clamp(3.75rem,18vw,7rem)] lg:text-[clamp(5.5rem,9.5vw,9rem)]' : 'max-w-[14ch] text-[clamp(3.25rem,14vw,6rem)] lg:text-[clamp(4rem,8vw,7rem)]')}>
            <Lettering cut={heading.length <= 26} text={heading} />
          </h1>
          {firstVisit && <p className="relative mt-9 max-w-md text-xl leading-snug font-semibold">Your cookbook is empty. Add a recipe once, then scale it for any crowd and cook it hands‑free.</p>}

          <div className="relative mt-7 flex flex-wrap items-stretch gap-3">
            <div className="relative min-w-0 flex-1 basis-64 sm:max-w-xl">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 z-10 size-5 -translate-y-1/2 stroke-[3] text-card-foreground" />
              <label htmlFor="recipe-search" className="sr-only">Search recipes and ingredients</label>
              <Input id="recipe-search" type="search" placeholder="Search recipes or ingredients" value={query} onChange={(e) => setQuery(e.target.value)} className="h-14 border-[3px] pl-12 text-lg shadow-[4px_4px_0_var(--drop)]" />
            </div>
            <Button asChild className="h-14 px-6 text-lg">
              <Link href={newHref}><Plus aria-hidden className="stroke-[3]" />{firstVisit ? 'Add your first recipe' : 'Add recipe'}</Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="size-14" aria-label="Cookbook options">
                  <MoreVertical aria-hidden className="size-6! stroke-[3]" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-52">
                <DropdownMenuItem asChild>
                  <Link href="/deleted">Deleted recipes</Link>
                </DropdownMenuItem>
                {scope && <DropdownMenuItem onSelect={() => setRenaming(true)}>Rename cookbook</DropdownMenuItem>}
                {scope && (
                  <DropdownMenuItem disabled={!!deleteBlocked} onSelect={() => setConfirmDelete(true)}>
                    Delete cookbook
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <Drips className="text-sun" />
      </header>

      {scope && deleteBlocked && <p className="sr-only">Delete cookbook is unavailable: {deleteBlocked}</p>}

      {renaming && scope && (
        <form onSubmit={(e) => onRename(e, scope)} className="mb-6 flex flex-wrap gap-3">
          <label className="sr-only" htmlFor="rename-cookbook">Cookbook name</label>
          <Input id="rename-cookbook" name="title" defaultValue={scope.title} maxLength={120} required autoFocus className="h-12 min-w-0 flex-1 basis-36" />
          <Button type="submit" className="h-12">Save</Button>
          <Button type="button" variant="ghost" className="h-12" onClick={() => setRenaming(false)}>Cancel</Button>
        </form>
      )}

      {nudge.show && (
        <section aria-labelledby="claim-card" className="note sheet-lift mb-10 p-5" data-tone="tip">
          <h2 id="claim-card" className="display text-3xl">Keep your recipes safe: create an account</h2>
          <p className="mt-2 max-w-2xl">You're using Sagebook as a guest. If you lose this device or clear its data, your recipes are gone.</p>
          <div className="on-sun mt-4 flex gap-3">
            <Button asChild className="h-11"><Link href="/signin?new">Create account</Link></Button>
            <Button variant="ghost" className="h-11" onClick={nudge.snooze}>Not now</Button>
          </div>
        </section>
      )}

      <div className="mb-10 flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-6">
        <nav aria-label="Cookbooks" className="-mx-4 flex gap-3 overflow-x-auto [scrollbar-width:none] px-5 py-1 sm:-mx-8 sm:px-9 lg:hidden">
          <Link href="/" aria-current={!cookbookId ? 'page' : undefined} data-on={!cookbookId} className={CHIP}>All</Link>
          {cookbooks.map((c) => (
            <Link key={c.id} href={`/?cookbook=${encodeURIComponent(c.id)}`} aria-current={c.id === cookbookId ? 'page' : undefined} data-on={c.id === cookbookId} className={cn(CHIP, 'max-w-[16rem]')} title={c.title}>
              <span className="truncate">{c.title}</span>
            </Link>
          ))}
          {!creating && <button type="button" className={cn(CHIP, 'gap-1')} onClick={() => setCreating(true)}><Plus aria-hidden className="size-4 stroke-[3]" />New cookbook</button>}
        </nav>
        <div role="group" aria-label="Filters" className="flex flex-wrap gap-3 px-1">
          <button type="button" aria-pressed={quick} data-on={quick} className={CHIP} onClick={() => setQuick(!quick)}>≤ 30 min</button>
          <button type="button" aria-pressed={makeAhead} data-on={makeAhead} className={CHIP} onClick={() => setMakeAhead(!makeAhead)}>Make-ahead</button>
        </div>
        {!creating && (
          <Button variant="ghost" className="ml-auto hidden h-11 lg:inline-flex" onClick={() => setCreating(true)}>
            <Plus aria-hidden className="stroke-[3]" />New cookbook
          </Button>
        )}
        {creating && (
          <form onSubmit={onCreate} className="flex w-full flex-wrap gap-3">
            <label className="sr-only" htmlFor="new-cookbook">New cookbook name</label>
            <Input id="new-cookbook" name="title" placeholder="Cookbook name" maxLength={120} required autoFocus className="h-12 min-w-0 flex-1 basis-36" />
            <Button type="submit" className="h-12">Create cookbook</Button>
            <Button type="button" variant="ghost" className="h-12" onClick={() => setCreating(false)}>Cancel</Button>
          </form>
        )}
      </div>

      {status === 'error' && (
        <div role="alert" className="note mb-8 p-4" data-tone="alert">
          <p className="font-semibold">Couldn't load your recipes.{recipes.length ? ' What you see may be out of date.' : ''}</p>
          <Button variant="outline" className="mt-3 h-11" onClick={retry}>Try again</Button>
        </div>
      )}

      {status === 'loading' && !recipes.length ? (
        <div aria-label="Loading your recipes" className={WALL}>
          {[0, 1, 2].map((i) => <Skeleton key={i} className="aspect-[4/3]" />)}
        </div>
      ) : empty === 'never' ? null : empty === 'scope' ? (
        <Blank sticker="whisk" title={`No recipes in ${scope?.title ?? 'this cookbook'} yet`}>
          <Button asChild className="h-auto min-h-12 max-w-full px-6 py-2 whitespace-normal"><Link href={newHref}>Add a recipe to {scope?.title ?? 'this cookbook'}</Link></Button>
        </Blank>
      ) : empty === 'filtered' ? (
        <Blank sticker="egg" title={query.trim() ? `No recipes match "${query.trim()}"` : 'No recipes match these filters'}>
          {query && <Button variant="outline" className="h-12" onClick={() => setQuery('')}>Clear search</Button>}
          {(quick || makeAhead) && <Button variant="outline" className="h-12" onClick={() => { setQuick(false); setMakeAhead(false); }}>Clear filters</Button>}
          {cookbookId && <Button asChild variant="outline" className="h-12"><Link href="/">Search all cookbooks</Link></Button>}
        </Blank>
      ) : (
        <ul className={WALL}>
          {visible.map((r, i) => (
            <li key={r.id} className={i === 0 ? 'sm:col-span-2 lg:col-span-3 lg:mb-6' : cn('rise', stagger(i - 1))}>
              <RecipeCard
                recipe={r}
                href={`/r/${encodeURIComponent(r.id)}`}
                feature={i === 0}
                cloth={cloths[i]}
                imprint={cookbooks.length > 1 ? titleOf(r.cookbookId) : undefined}
                extra={!cookbookId && cookbooks.length > 1 ? titleOf(r.cookbookId) : undefined}
              />
            </li>
          ))}
        </ul>
      )}

      {starters.length > 0 && (
        <section aria-labelledby="kitchen-heading" className={cn('bleed on-ink -mb-24 pt-16 pb-28 lg:pt-24', firstVisit ? 'mt-0' : 'mt-24')}>
          <div className="mb-10 lg:mb-14">
            <h2 id="kitchen-heading" className="display text-[clamp(3.5rem,15vw,6rem)] lg:text-[clamp(5rem,8.5vw,8rem)]"><Lettering text="From the Sagebook kitchen" /></h2>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">Original recipes to start from. Open one to scale it, or save it to your cookbook and make it yours.</p>
          </div>
          <ul className={WALL}>
            {starters.map((r, i) => (
              <li key={r.id} className={cn('rise', stagger(i))}>
                <RecipeCard recipe={r} cloth={starterCloths[i]} href={`/explore/${encodeURIComponent(r.id)}`} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {scope && (
        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogTitle>Delete cookbook "{scope.title}"?</AlertDialogTitle>
            <AlertDialogDescription>It's empty. This can't be undone.</AlertDialogDescription>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => onDelete(scope)}>Delete cookbook</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
