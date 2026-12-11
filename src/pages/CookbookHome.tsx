import { Clock, MoreVertical, Search, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from '@/components/Link';
import { toastCommit, toastError } from '@/components/notify';
import { PageTitle } from '@/components/PageTitle';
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
import { emptyKind, totalMinutes, visibleRecipes } from '@/lib/home';
import { cn } from '@/lib/utils';
import { createCookbook, deleteCookbook, renameCookbook } from '@/services/recipes';
import type { Cookbook } from '@/types/recipe';

const chip = (active: boolean) =>
  cn('inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm', active ? 'border-foreground bg-foreground text-background' : 'bg-background');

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

  return (
    <>
      <PageTitle
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-11" aria-label="Cookbook options">
                <MoreVertical aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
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
        }
      >
        {scope ? scope.title : 'All recipes'}
      </PageTitle>

      {scope && deleteBlocked && <p className="sr-only">Delete cookbook is unavailable: {deleteBlocked}</p>}

      {renaming && scope && (
        <form onSubmit={(e) => onRename(e, scope)} className="mb-4 flex gap-2">
          <label className="sr-only" htmlFor="rename-cookbook">Cookbook name</label>
          <Input id="rename-cookbook" name="title" defaultValue={scope.title} maxLength={120} required autoFocus className="h-11" />
          <Button type="submit" className="h-11">Save</Button>
          <Button type="button" variant="ghost" className="h-11" onClick={() => setRenaming(false)}>Cancel</Button>
        </form>
      )}

      {nudge.show && (
        <section aria-labelledby="claim-card" className="mb-4 rounded-lg border p-4">
          <h2 id="claim-card" className="font-semibold">Keep your recipes safe — claim your account</h2>
          <p className="mt-1 text-sm text-muted-foreground">You're using Sagebook as a guest. If you lose this device or clear its data, your recipes are gone.</p>
          <div className="mt-3 flex gap-2">
            <Button asChild className="h-11"><Link href="/settings">Claim account</Link></Button>
            <Button variant="ghost" className="h-11" onClick={nudge.snooze}>Not now</Button>
          </div>
        </section>
      )}

      <div className="relative mb-3">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <label htmlFor="recipe-search" className="sr-only">Search recipes and ingredients</label>
        <Input id="recipe-search" type="search" placeholder="Search recipes or ingredients" value={query} onChange={(e) => setQuery(e.target.value)} className="h-11 pl-9" />
      </div>

      <nav aria-label="Cookbooks" className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
        <Link href="/" aria-current={!cookbookId ? 'page' : undefined} className={chip(!cookbookId)}>All</Link>
        {cookbooks.map((c) => (
          <Link key={c.id} href={`/?cookbook=${encodeURIComponent(c.id)}`} aria-current={c.id === cookbookId ? 'page' : undefined} className={cn(chip(c.id === cookbookId), 'max-w-[16rem]')} title={c.title}>
            <span className="truncate">{c.title}</span>
          </Link>
        ))}
        {!creating && <button type="button" className={chip(false)} onClick={() => setCreating(true)}>+ New cookbook</button>}
      </nav>
      {creating ? (
        <form onSubmit={onCreate} className="mb-3 flex gap-2">
          <label className="sr-only" htmlFor="new-cookbook">New cookbook name</label>
          <Input id="new-cookbook" name="title" placeholder="Cookbook name" maxLength={120} required autoFocus className="h-11" />
          <Button type="submit" className="h-11">Create cookbook</Button>
          <Button type="button" variant="ghost" className="h-11" onClick={() => setCreating(false)}>Cancel</Button>
        </form>
      ) : (
        <Button variant="ghost" className="mb-2 hidden h-11 lg:inline-flex" onClick={() => setCreating(true)}>+ New cookbook</Button>
      )}

      <div role="group" aria-label="Filters" className="mb-4 flex gap-2">
        <button type="button" aria-pressed={quick} className={chip(quick)} onClick={() => setQuick(!quick)}>≤ 30 min</button>
        <button type="button" aria-pressed={makeAhead} className={chip(makeAhead)} onClick={() => setMakeAhead(!makeAhead)}>Make-ahead</button>
      </div>

      {status === 'error' && (
        <div role="alert" className="mb-4 rounded-md border border-destructive p-3">
          <p>Couldn't load your recipes.{recipes.length ? ' What you see may be out of date.' : ''}</p>
          <Button variant="outline" className="mt-2 h-11" onClick={retry}>Try again</Button>
        </div>
      )}

      {status === 'loading' && !recipes.length ? (
        <div aria-label="Loading your recipes" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
      ) : empty === 'never' ? (
        <section className="rounded-lg border p-6 text-center">
          <h2 className="text-lg font-semibold">Your cookbook is empty</h2>
          <p className="mt-1 text-muted-foreground">Add a recipe once, then scale it and cook it hands-free.</p>
          <Button asChild className="mt-4 h-auto min-h-11 max-w-full whitespace-normal py-2"><Link href={newHref}>Add your first recipe</Link></Button>
        </section>
      ) : empty === 'scope' ? (
        <section className="rounded-lg border p-6 text-center">
          <h2 className="text-lg font-semibold break-words">No recipes in {scope?.title ?? 'this cookbook'} yet</h2>
          <Button asChild className="mt-4 h-auto min-h-11 max-w-full whitespace-normal py-2"><Link href={newHref}>Add a recipe to {scope?.title ?? 'this cookbook'}</Link></Button>
        </section>
      ) : empty === 'filtered' ? (
        <section className="rounded-lg border p-6 text-center">
          <h2 className="text-lg font-semibold break-words">{query.trim() ? `No recipes match "${query.trim()}"` : 'No recipes match these filters'}</h2>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {query && <Button variant="outline" className="h-11" onClick={() => setQuery('')}>Clear search</Button>}
            {(quick || makeAhead) && <Button variant="outline" className="h-11" onClick={() => { setQuick(false); setMakeAhead(false); }}>Clear filters</Button>}
            {cookbookId && <Button asChild variant="outline" className="h-11"><Link href="/">Search all cookbooks</Link></Button>}
          </div>
        </section>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((r) => (
            <li key={r.id}>
              <Link href={`/r/${encodeURIComponent(r.id)}`} className="flex h-full gap-3 rounded-lg border p-3 hover:bg-muted">
                {r.photoUrl && <img src={r.photoUrl} alt="" className="size-20 shrink-0 rounded-md object-cover" loading="lazy" />}
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="line-clamp-2 font-semibold break-words" title={r.title}>{r.title}</span>
                  <span className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><Clock aria-hidden className="size-3.5" />{totalMinutes(r)} min</span>
                    <span className="inline-flex items-center gap-1"><Users aria-hidden className="size-3.5" />{r.baseServings} servings</span>
                  </span>
                  {!cookbookId && cookbooks.length > 1 && <span className="truncate text-xs text-muted-foreground">{titleOf(r.cookbookId)}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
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
