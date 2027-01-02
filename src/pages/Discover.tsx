import { Search, X } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { PageTitle } from '@/components/PageTitle';
import { LibraryCard, LIBRARY_WALL } from '@/components/RecipeCard';
import { SageDots } from '@/components/SageDots';
import { Sticker } from '@/components/Sticker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useLibrary } from '@/hooks/useLibrary';
import { navigate, replaceUrl, useRoute } from '@/hooks/useRoute';
import { askNext } from '@/hooks/useSageChat';
import { ANY, COURSES, LEVELS, libraryHref, readFilters, searchLibrary, TIMES, type LibraryFilters } from '@/lib/library';

const PAGE = 24;
const CHIP = 'tag inline-flex min-h-11 shrink-0 items-center px-4 font-bold whitespace-nowrap data-[on=true]:text-background';
const timeLabel = (m: number) => (m < 60 ? `${m} min or less` : m === 60 ? '1 hour or less' : `${m / 60} hours or less`);

/** /discover: the recipe library. Search and filters live in the address, so Back from a recipe lands where the cook was. */
export default function Discover() {
  const { search } = useRoute();
  const { library, status, retry } = useLibrary();
  const filters = readFilters(search);
  const [query, setQuery] = useState(filters.query);
  const shown = Math.max(PAGE, Number(search.get('show')) || 0);

  const written = useRef(filters.query); // what this page last put in the address
  const go = (next: LibraryFilters, show = PAGE) => {
    written.current = next.query;
    const href = libraryHref(next);
    replaceUrl(show > PAGE ? `${href}${href.includes('?') ? '&' : '?'}show=${show}` : href);
  };
  const set = (patch: Partial<LibraryFilters>) => go({ ...filters, query, ...patch });

  // The address follows the typing a moment later: browsers refuse a hundred changes in a row.
  useEffect(() => {
    if (query === filters.query) return;
    const t = setTimeout(() => set({}), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only typing starts it
  }, [query]);

  // Changed by something else (the Discover tab pressed again): the box follows.
  useEffect(() => {
    if (filters.query !== written.current) setQuery((written.current = filters.query));
  }, [filters.query]);

  const typed = useDeferredValue(query);
  const { query: _q, ...rest } = filters;
  const key = JSON.stringify(rest);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands in for the filters
  const found = useMemo(() => searchLibrary(library, { ...rest, query: typed }), [library, typed, key]);
  const cuisines = useMemo(() => [...new Set(library.flatMap((r) => r.cuisine))].sort(), [library]);
  const filtered = Boolean(query.trim()) || key !== JSON.stringify((({ query: _, ...any }) => any)(ANY));

  const clear = () => {
    setQuery('');
    go(ANY);
  };
  const ask = () => {
    askNext(query.trim() ? `Write a recipe for ${query.trim()}.` : 'Give me some ideas for dinner');
    navigate('/new');
  };

  return (
    <div className="bleed">
      <PageTitle sticker="whisk" intro={library.length ? `${library.length.toLocaleString('en')} recipes to scale, save and cook.` : 'Recipes to scale, save and cook.'}>Discover</PageTitle>

      <search aria-label="Recipe library" className="grid gap-4">
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 z-10 size-5 -translate-y-1/2 stroke-[3] text-card-foreground" />
          <label htmlFor="library-search" className="sr-only">Search by dish or ingredients</label>
          <Input id="library-search" type="search" enterKeyHint="search" placeholder="Search by dish or ingredients" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} className="h-14 border-[3px] pl-12 text-lg shadow-[4px_4px_0_var(--drop)]" />
        </div>

        <div role="group" aria-label="Kind of dish" className="-mx-4 flex gap-3 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-1">
          {COURSES.map(([k, label]) => <button key={k} type="button" aria-pressed={filters.course === k} data-on={filters.course === k} className={CHIP} onClick={() => set({ course: filters.course === k ? '' : k })}>{label}</button>)}
        </div>

        <div className="grid grid-cols-3 gap-x-2 gap-y-3 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
          <Pick label="Cuisine" value={filters.cuisine} onChange={(cuisine) => set({ cuisine })} options={[['', 'Cuisine'], ...cuisines.map((c): [string, string] => [c, c])]} />
          <Pick label="Time" value={String(filters.minutes)} onChange={(v) => set({ minutes: Number(v) })} options={[['0', 'Time'], ...TIMES.map((m): [string, string] => [String(m), timeLabel(m)])]} />
          <Pick label="Difficulty" value={String(filters.level)} onChange={(v) => set({ level: Number(v) })} options={[['0', 'Level'], ...LEVELS.slice(1).map((l, i): [string, string] => [String(i + 1), l])]} />
          <div role="group" aria-label="Without" className="col-span-3 flex flex-wrap gap-3 px-1">
            <button type="button" aria-pressed={filters.noMeat} data-on={filters.noMeat} className={CHIP} onClick={() => set({ noMeat: !filters.noMeat })}>No meat or fish</button>
            <button type="button" aria-pressed={filters.noEgg} data-on={filters.noEgg} className={CHIP} onClick={() => set({ noEgg: !filters.noEgg })}>No egg</button>
          </div>
        </div>
        {(filters.noMeat || filters.noEgg) && <p className="text-sm text-muted-foreground">Worked out from each ingredient list. For an allergy, check the recipe yourself.</p>}
      </search>

      <section aria-labelledby="found" className="mt-4 sm:mt-8">
        <div className="mb-3 sm:mb-6 flex min-h-11 flex-wrap items-center gap-x-5 gap-y-2">
          <h2 id="found" aria-live="polite" className="text-lg font-bold">{status === 'ready' ? `${found.length.toLocaleString('en')} ${found.length === 1 ? 'recipe' : 'recipes'}` : status === 'loading' ? 'Opening the library' : ''}</h2>
          {filtered && <button type="button" onClick={clear} className="inline-flex min-h-11 items-center gap-1.5 font-bold underline underline-offset-4"><X aria-hidden className="size-4 stroke-[3]" />Clear all</button>}
        </div>

        {status === 'error' ? (
          <div role="alert" className="note p-5" data-tone="alert">
            <p className="font-semibold">Couldn't open the recipe library. Check your connection.</p>
            <Button variant="outline" className="mt-3 h-11" onClick={retry}>Try again</Button>
          </div>
        ) : status === 'loading' ? (
          <div aria-hidden className={LIBRARY_WALL}>{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="aspect-[4/3]" />)}</div>
        ) : found.length === 0 ? (
          <div className="sheet flex flex-col items-start gap-6 p-6 sm:flex-row sm:items-center sm:gap-10 sm:p-10">
            <Sticker name="egg" className="w-28 -rotate-6 sm:w-36" />
            <div className="min-w-0">
              <h3 className="display text-4xl wrap-anywhere sm:text-5xl">{query.trim() ? `Nothing for "${query.trim()}"` : 'Nothing fits all of these'}</h3>
              <p className="mt-3 text-lg">Try fewer words or filters, or let the Sage write it for you.</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button className="h-12 px-6" onClick={ask}><SageDots icon="spark" className="size-5!" />Ask the Sage</Button>
                <Button variant="outline" className="h-12 px-6" onClick={clear}>Clear all</Button>
              </div>
            </div>
          </div>
        ) : (
          <>
            <ul className={LIBRARY_WALL}>{found.slice(0, shown).map((r) => <li key={r.recipe.id}><LibraryCard item={r} /></li>)}</ul>
            {found.length > shown && <Button variant="outline" className="mx-auto mt-12 flex h-12 px-8" onClick={() => go({ ...filters, query }, shown + PAGE)}>Show more</Button>}
          </>
        )}
      </section>

      <p className="mt-14 max-w-2xl text-sm text-muted-foreground">Most recipes come from the <a href="https://en.wikibooks.org/wiki/Cookbook:Table_of_Contents" target="_blank" rel="noopener noreferrer" className="underline">Wikibooks Cookbook</a>, written by its contributors and free to share under CC BY-SA 4.0. Each one links to its source. We haven't cooked them all, so use your judgement.</p>
    </div>
  );
}

function Pick({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  const id = `pick-${label.toLowerCase()}`;
  return (
    <div className="min-w-0 sm:w-48">
      <label htmlFor={id} className="sr-only">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="h-12 w-full truncate rounded-lg border-[2.5px] border-input bg-card px-2 text-[0.9375rem] font-semibold sm:px-3 sm:text-base text-card-foreground">
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </div>
  );
}
