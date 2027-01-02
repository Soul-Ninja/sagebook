import { ArrowLeft, ArrowRight, MoreVertical, Plus, Search } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Drips, Lettering } from '@/components/Lettering';
import { Link } from '@/components/Link';
import { LibraryShelf } from '@/components/LibraryShelf';
import { toastCommit, toastError } from '@/components/notify';
import { groundOf, LibraryCard, LIBRARY_WALL, RecipeCard } from '@/components/RecipeCard';
import { SageDots } from '@/components/SageDots';
import { Sticker } from '@/components/Sticker';
import { feedCloths } from '@/data/starters';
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
import { useLibrary } from '@/hooks/useLibrary';
import { navigate, useRoute } from '@/hooks/useRoute';
import { askNext } from '@/hooks/useSageChat';
import { usePrefs } from '@/hooks/usePrefs';
import { emptyKind, liveRecipes, QUICK_MINUTES, visibleRecipes } from '@/lib/home';
import { dietOf } from '@/lib/ideas';
import { ANY, COURSES, isCopyOf, libraryHref, searchLibrary } from '@/lib/library';
import { mealNow, openers } from '@/lib/suggestions';
import type { StickerName } from '@/lib/stickers';
import { cn } from '@/lib/utils';
import { KEYS, readLocal } from '@/services/device';
import { createCookbook, deleteCookbook, renameCookbook } from '@/services/recipes';
import type { Cookbook, Recipe } from '@/types/recipe';

/** Offered when making a cookbook, so nobody starts from a blank name. */
const IDEAS = ['Breakfast', 'Everyday', 'Sweets', 'Snacks', 'Drinks', 'Festive'];

const CHIP = 'tag inline-flex min-h-11 shrink-0 items-center px-4 font-bold data-[on=true]:text-background';
const WALL = 'grid gap-x-7 gap-y-11 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-16';
/** Library recipes shown under a search here; the rest are on Discover. */
const FEW = 8;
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

/** The cook's cookbooks as books on a shelf. Every recipe is in exactly one; the page below shows them all together. */
function Shelf({ cookbooks, recipes, defaultId }: { cookbooks: Cookbook[]; recipes: Recipe[]; defaultId: string }) {
  const live = liveRecipes(recipes);
  const cloths = feedCloths(cookbooks);
  const BOOK = 'relative flex h-36 w-full flex-col overflow-clip rounded-lg border-[3px] py-3.5 pr-3 pl-8 text-left';
  return (
    <section aria-labelledby="shelf" className="mb-12">
      <h2 id="shelf" className="display text-4xl sm:text-5xl">Cookbooks</h2>
      <p className="mt-1.5 text-lg text-muted-foreground">Your recipes, in groups. All of them together are below.</p>
      <ul className="-mx-4 mt-4 flex snap-x gap-4 overflow-x-auto px-4 pt-1 pb-3 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4 xl:grid-cols-5">
        {cookbooks.map((c, i) => {
          const n = live.filter((r) => r.cookbookId === c.id).length;
          return (
            <li key={c.id} className="w-40 shrink-0 snap-start scroll-ml-4 sm:w-auto">
              <Link href={`/recipes?cookbook=${encodeURIComponent(c.id)}`} title={c.title} data-cloth={cloths[i]} className={cn(BOOK, 'poster border-ink shadow-[4px_4px_0_var(--card-drop)] transition-[translate] duration-150 hover:-translate-y-1 before:absolute before:inset-y-0 before:left-0 before:w-4.5 before:border-r-[3px] before:border-current before:bg-current/15', groundOf(cloths[i]!))}>
                <span className="display line-clamp-3 text-[1.625rem] wrap-anywhere">{c.title}</span>
                <span className="mt-auto text-sm font-bold">{n} {n === 1 ? 'recipe' : 'recipes'}{c.id === defaultId && cookbooks.length > 1 && <span className="block font-medium">New ones go here</span>}</span>
              </Link>
            </li>
          );
        })}
        <li className="w-40 shrink-0 snap-start scroll-ml-4 sm:w-auto">
          <Link href="/recipes?newbook" className={cn(BOOK, 'items-center justify-center gap-2 border-dashed border-border pl-3 text-center font-bold transition-colors duration-150 hover:bg-secondary')}>
            <Plus aria-hidden className="size-7 stroke-[3]" />New cookbook
          </Link>
        </li>
      </ul>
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
  const [{ order, starters: withIdeas, aboutCook }] = usePrefs();
  const { library, status: libraryStatus } = useLibrary();
  const creating = search.has('newbook'); // in the address, so the sidebar's + can open it
  const stopCreating = () => navigate('/recipes', { replace: true });
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const filters = { query, cookbookId, quick, makeAhead };
  const visible = visibleRecipes(recipes, filters, order);
  const cloths = feedCloths(visible);
  const scope = cookbooks.find((c) => c.id === cookbookId);
  const titleOf = (id: string) => cookbooks.find((c) => c.id === id)?.title ?? '';
  const newHref = cookbookId ? `/new?cookbook=${encodeURIComponent(cookbookId)}` : '/new';
  // Only an empty cookbook (no live or deleted recipes) that isn't the last one can be deleted.
  const scopeHasRecipes = recipes.some((r) => r.cookbookId === cookbookId);
  const deleteBlocked = scopeHasRecipes ? 'Move its recipes to another cookbook first.' : cookbooks.length <= 1 ? "You can't delete your only cookbook." : null;

  const create = async (title: string) => {
    if (!title) return;
    try {
      toastCommit(await createCookbook(user.uid, title), `Made the cookbook "${title}"`);
      stopCreating();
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
      navigate('/recipes', { replace: true });
      toastCommit(result, `Deleted cookbook "${cb.title}"`);
    } catch {
      toastError(`Couldn't delete "${cb.title}". Try again.`);
    }
  };

  const empty = visible.length ? null : emptyKind(recipes, filters);

  const firstVisit = empty === 'never';
  const searching = Boolean(query.trim());
  const inLibrary = cookbookId || !searching ? [] : searchLibrary(library, { ...ANY, query, minutes: quick ? QUICK_MINUTES : 0 }).filter((r) => !visible.some(isCopyOf(r.recipe))); // one that is saved already shows above
  const meal = mealNow(new Date().getHours());
  const diet = dietOf(aboutCook);
  // Ideas keep to "About your cooking"; without them when the library can't check what it says, like an allergy.
  const ideas = !cookbookId && !searching && withIdeas && diet && libraryStatus !== 'error' ? searchLibrary(library, { ...ANY, ...diet, course: meal.course }) : null;
  const questions = openers({ now: new Date(), recipes, about: aboutCook, asked: readLocal<string[]>(KEYS.foods, []) });
  const ask = (question: string) => {
    askNext(question);
    navigate('/new');
  };

  return (
    <>
      {/* The yellow field: what this page is for, and the two ways to a recipe. Kept low, so the recipes are on the first screen. */}
      <header className="band bleed on-sun mb-20">
        <div className="relative z-20 pt-6 pb-6 sm:pt-10 sm:pb-8">
          <Sticker name="pot" className="drift pointer-events-none absolute top-8 right-0 hidden w-40 rotate-8 md:block" />
          <div className="flex items-start gap-3 md:pr-48">
            <h1 tabIndex={-1} className={cn('display min-w-0 flex-1 outline-none', scope && scope.title.length > 26 ? 'text-[clamp(2.25rem,8vw,3.5rem)]' : 'text-[clamp(2.75rem,11.5vw,4.5rem)] lg:text-[4.75rem]')}>
              <Lettering cut={!scope || scope.title.length <= 18} text={scope ? scope.title : 'What are you cooking?'} />
            </h1>
            {scope && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" className="size-12" aria-label="Cookbook options">
                    <MoreVertical aria-hidden className="size-6! stroke-[3]" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-52">
                  <DropdownMenuItem onSelect={() => setRenaming(true)}>Rename cookbook</DropdownMenuItem>
                  <DropdownMenuItem disabled={!!deleteBlocked} onSelect={() => setConfirmDelete(true)}>Delete cookbook</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          <div className="relative mt-5 flex flex-wrap items-stretch gap-3 md:pr-48">
            <div className="relative min-w-0 flex-1 basis-64 sm:max-w-xl">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 z-10 size-5 -translate-y-1/2 stroke-[3] text-card-foreground" />
              <label htmlFor="recipe-search" className="sr-only">{scope ? `Search ${scope.title}` : 'Search recipes by dish or ingredients'}</label>
              <Input id="recipe-search" type="search" enterKeyHint="search" placeholder={scope ? 'Search this cookbook' : 'Search by dish or ingredients'} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} className="h-14 border-[3px] pl-12 text-lg shadow-[4px_4px_0_var(--drop)]" />
            </div>
            {scope
              ? <Button asChild className="h-14 px-6 text-lg"><Link href={newHref}><Plus aria-hidden className="stroke-[3]" />Add recipe</Link></Button>
              : <Button className="h-14 px-6 text-lg max-sm:flex-1" onClick={() => (searching ? ask(query.trim()) : navigate('/new'))}><SageDots icon="spark" className="size-6!" />Ask the Sage</Button>}
          </div>

          {!scope && !searching && (
            <ul aria-label="Questions for the Sage" className="-mx-4 mt-3 flex gap-x-3 gap-y-1 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-1 md:pr-48">
              {questions.map((q) => <li key={q} className="shrink-0"><button type="button" className="tag inline-flex min-h-11 items-center px-4 text-[0.9375rem] font-bold whitespace-nowrap text-card-foreground" onClick={() => ask(q)}>{q}</button></li>)}
            </ul>
          )}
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

      {creating && (
        <section aria-labelledby="new-cookbook-title" className="sheet sheet-lift mb-10 p-5 sm:p-7">
          <h2 id="new-cookbook-title" className="display text-4xl">New cookbook</h2>
          <p className="mt-2 text-lg">A cookbook groups recipes that belong together. Name your own, or tap one:</p>
          <ul className="mt-4 flex flex-wrap gap-3">
            {IDEAS.filter((t) => !cookbooks.some((c) => c.title.trim().toLowerCase() === t.toLowerCase())).map((t) => (
              <li key={t}><button type="button" className={CHIP} onClick={() => void create(t)}>{t}</button></li>
            ))}
          </ul>
          <form onSubmit={(e) => { e.preventDefault(); void create(String(new FormData(e.currentTarget).get('title') ?? '').trim()); }} className="mt-5 flex flex-wrap gap-3">
            <label className="sr-only" htmlFor="new-cookbook">Cookbook name</label>
            <Input id="new-cookbook" name="title" placeholder="Cookbook name" maxLength={120} required autoFocus className="h-12 min-w-0 flex-1 basis-48" />
            <Button type="submit" className="h-12">Make cookbook</Button>
            <Button type="button" variant="ghost" className="h-12" onClick={stopCreating}>Cancel</Button>
          </form>
        </section>
      )}

      {ideas && (
        <div className="mb-14">
          <LibraryShelf id="ideas" title={meal.title} href={libraryHref({ ...diet, course: meal.course })} more="See all" items={libraryStatus === 'ready' ? ideas : null} />
          <nav aria-label="Kinds of dishes" className="-mx-4 mt-5 flex gap-3 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-1">
            <Link href="/discover" className={cn(CHIP, 'text-background [--tag:var(--foreground)]')}>All {library.length > 0 && library.length.toLocaleString('en')} recipes</Link>
            {COURSES.filter(([k]) => k !== meal.course).map(([k, label]) => <Link key={k} href={libraryHref({ course: k })} className={cn(CHIP, 'whitespace-nowrap')}>{label}</Link>)}
          </nav>
        </div>
      )}

      {firstVisit && !creating && !searching && status !== 'loading' && (
        <section aria-labelledby="yours" className="sheet mb-12 p-6 sm:p-8">
          <h2 id="yours" className="display text-4xl sm:text-5xl">Your recipes go here</h2>
          <p className="mt-3 max-w-xl text-lg">Save any recipe you like, or add one of your own. Then scale it for any number of people and cook it step by step.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button asChild className="h-12 px-6"><Link href="/discover">Find a recipe</Link></Button>
            <Button asChild variant="outline" className="h-12 px-6"><Link href="/new"><Plus aria-hidden className="stroke-[3]" />Add your own</Link></Button>
          </div>
        </section>
      )}

      {!cookbookId && !firstVisit && !creating && !searching && <Shelf cookbooks={cookbooks} recipes={recipes} defaultId={`${user.uid}-default`} />}

      {!cookbookId && !firstVisit && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h2 className="display text-4xl sm:text-5xl">{searching ? 'In your recipes' : 'Your recipes'}</h2>
          {!searching && <Button asChild variant="outline" className="h-12 px-5"><Link href={newHref}><Plus aria-hidden className="stroke-[3]" />Add recipe</Link></Button>}
        </div>
      )}
      {(cookbookId || !firstVisit) && (
        <div className="mb-8 flex flex-wrap items-center gap-3 px-1">
          {cookbookId && <Link href="/recipes" className={cn(CHIP, 'gap-1.5')}><ArrowLeft aria-hidden className="size-4.5 stroke-[3]" />All recipes</Link>}
          <div role="group" aria-label="Filters" className="flex flex-wrap gap-3">
            <button type="button" aria-pressed={quick} data-on={quick} className={CHIP} onClick={() => setQuick(!quick)}>≤ 30 min</button>
            <button type="button" aria-pressed={makeAhead} data-on={makeAhead} className={CHIP} onClick={() => setMakeAhead(!makeAhead)}>Make-ahead</button>
          </div>
        </div>
      )}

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
      ) : empty === 'filtered' && searching && inLibrary.length > 0 && !makeAhead ? (
        <p className="text-lg">None of yours match, but the library has some.</p>
      ) : empty === 'filtered' ? (
        <Blank sticker="egg" title={query.trim() ? `No recipes match "${query.trim()}"` : 'No recipes match these filters'}>
          {searching && !cookbookId && <Button className="h-12 px-6" onClick={() => ask(`Write a recipe for ${query.trim()}.`)}><SageDots icon="spark" className="size-5!" />Ask the Sage to write it</Button>}
          {query && <Button variant="outline" className="h-12" onClick={() => setQuery('')}>Clear search</Button>}
          {(quick || makeAhead) && <Button variant="outline" className="h-12" onClick={() => { setQuick(false); setMakeAhead(false); }}>Clear filters</Button>}
          {cookbookId && <Button asChild variant="outline" className="h-12"><Link href="/recipes">Search all cookbooks</Link></Button>}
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

      {searching && !cookbookId && (firstVisit || inLibrary.length > 0) && (
        <section aria-labelledby="from-library" className={cn(!firstVisit && 'mt-16')}>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
            <h2 id="from-library" className="display text-4xl sm:text-5xl">In the library</h2>
            {inLibrary.length > FEW && <Link href={libraryHref({ query: query.trim(), minutes: quick ? QUICK_MINUTES : 0 })} className="inline-flex min-h-11 items-center gap-1.5 font-bold underline-offset-4 hover:underline">All {inLibrary.length}<ArrowRight aria-hidden className="size-4.5 stroke-[3]" /></Link>}
          </div>
          {inLibrary.length > 0 ? (
            <ul className={LIBRARY_WALL}>{inLibrary.slice(0, FEW).map((r) => <li key={r.recipe.id}><LibraryCard item={r} /></li>)}</ul>
          ) : libraryStatus === 'loading' ? <p role="status" className="text-lg">Opening the library…</p>
          : libraryStatus === 'error' ? <p role="alert" className="text-lg">Couldn't open the recipe library. Check your connection.</p>
          : (
            <Blank sticker="egg" title={`Nothing for "${query.trim()}"`}>
              <Button className="h-12 px-6" onClick={() => ask(`Write a recipe for ${query.trim()}.`)}><SageDots icon="spark" className="size-5!" />Ask the Sage to write it</Button>
              <Button variant="outline" className="h-12" onClick={() => setQuery('')}>Clear search</Button>
            </Blank>
          )}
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
