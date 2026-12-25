import { BookmarkPlus, ChefHat, ChevronDown, Globe, Info, Minus, MoreVertical, Play, Plus, Timer as TimerIcon } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from '@/components/Link';
import { toastCommit, toastError } from '@/components/notify';
import { PageTitle } from '@/components/PageTitle';
import { ForkCredit, LikeBar, SaveCopyButton } from '@/components/PostActions';
import { MetaLine } from '@/components/RecipeCard';
import { LogoMark } from '@/components/shell/Logo';
import { clothFor, starterById, starterCopy } from '@/data/starters';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { Slider } from '@/components/ui/slider';
import { useUser } from '@/hooks/useAuth';
import { useRecipe } from '@/hooks/useCookbook';
import { useCookbooks } from '@/hooks/useCookbooks';
import { useOnline } from '@/hooks/useOnline';
import { navigate } from '@/hooks/useRoute';
import { Contact } from '@/pages/Legal';
import { usePost } from '@/hooks/useWorld';
import { useScalerView } from '@/hooks/useScalerView';
import { clockText } from '@/lib/editor';
import { factorText, MAX_SERVINGS, MIN_SERVINGS, MODE_INFO, recipeTasteTags, TASTE_LABELS, TASTE_STEPS, type ScaledRow } from '@/lib/scaling';
import { ingredientThreads, type StepRef } from '@/lib/threads';
import { cn } from '@/lib/utils';
import { adaptedFrom, postAsRecipe, thumbUrl, WORLD_OPEN } from '@/lib/world';
import { Byline } from '@/pages/World';
import { deleteRecipe, moveRecipe, newRecipeId, restoreRecipe, saveRecipe, unpublishRecipe } from '@/services/recipes';
import type { Post, Recipe, VideoClipBlock } from '@/types/recipe';

export default function RecipeDetail({ recipeId }: { recipeId: string }) {
  const { recipe, status } = useRecipe(recipeId);
  if (status === 'loading') return <LoadingRecipe />;
  if (!recipe) {
    // Same message for missing and not-yours: no existence leak.
    return (
      <NotFound />
    );
  }
  return <Detail recipe={recipe} />;
}

function LoadingRecipe() {
  return (
    <div aria-label="Loading the recipe" className="space-y-3">
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-40" />
    </div>
  );
}

/** /world/:id: somebody's shared recipe, read-only. */
export function PostDetail({ postId }: { postId: string }) {
  const { post, status } = usePost(postId);
  const recipe = useMemo(() => post && postAsRecipe(post), [post]);
  if (status === 'loading') return <LoadingRecipe />;
  if (post && recipe) return <Detail recipe={recipe} post={post} />;
  return (
    <div>
      <PageTitle>Recipe not found</PageTitle>
      <p>Its cook may have stopped sharing it.</p>
      <Link href="/world" className="inline-flex min-h-11 items-center underline underline-offset-4">Go to the World</Link>
    </div>
  );
}

function NotFound() {
  return (
    <div>
      <PageTitle>Recipe not found</PageTitle>
      <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">Go to your cookbook</Link>
    </div>
  );
}

/** A starter recipe from the Sagebook kitchen: read and scale it here, save a copy to cook it. */
export function StarterDetail({ starterId }: { starterId: string }) {
  const recipe = starterById(starterId);
  return recipe ? <Detail recipe={recipe} starter /> : <NotFound />;
}

/** `post`: the recipe is this public copy, so nothing about it can be changed here. */
function Detail({ recipe, starter = false, post }: { recipe: Recipe; starter?: boolean; post?: Post }) {
  const user = useUser();
  const { cookbooks } = useCookbooks(user.uid);
  const view = useScalerView(recipe);
  const href = `/r/${encodeURIComponent(recipe.id)}`;
  const otherCookbooks = cookbooks.filter((c) => c.id !== recipe.cookbookId);
  const cookbookTitle = cookbooks.find((c) => c.id === recipe.cookbookId)?.title;
  const isAuthor = recipe.authorId === user.uid;
  const origin = post && adaptedFrom(post.source);
  const [saving, setSaving] = useState(false);

  const onSaveStarter = async () => {
    const target = cookbooks.find((c) => c.id === `${user.uid}-default`) ?? cookbooks[0];
    if (!target) return toastError("Couldn't find a cookbook to save into. Try again in a moment.");
    const id = newRecipeId();
    setSaving(true);
    try {
      const result = await saveRecipe(starterCopy(recipe, id, user.uid, target.id));
      navigate(`/r/${encodeURIComponent(id)}`);
      toastCommit(result, `Saved "${recipe.title}" to ${target.title}`);
    } catch {
      toastError(`Couldn't save "${recipe.title}". Try again.`);
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    try {
      const result = await deleteRecipe(recipe);
      navigate('/');
      toastCommit(result, `Deleted "${recipe.title}"`, () => restoreRecipe(recipe.id).catch(() => toastError("Couldn't undo. Restore it from Deleted recipes.")));
    } catch {
      toastError(`Couldn't delete "${recipe.title}". Try again.`);
    }
  };

  const onMove = async (to: { id: string; title: string }) => {
    const from = recipe.cookbookId;
    try {
      toastCommit(await moveRecipe(recipe.id, to.id), `Moved "${recipe.title}" to ${to.title}`, () => moveRecipe(recipe.id, from).catch(() => toastError("Couldn't move it back. Try again.")));
    } catch {
      toastError(`Couldn't move "${recipe.title}". Try again.`);
    }
  };

  const onUnpublish = async () => {
    try {
      toastCommit(await unpublishRecipe(recipe.id), `Stopped sharing "${recipe.title}"`);
    } catch {
      toastError(`Couldn't stop sharing "${recipe.title}". Try again.`);
    }
  };

  const onRestore = async () => {
    try {
      toastCommit(await restoreRecipe(recipe.id), `Restored "${recipe.title}"`);
    } catch {
      toastError(`Couldn't restore "${recipe.title}". Try again.`);
    }
  };

  const threads = useMemo(() => ingredientThreads(recipe), [recipe]);
  const [selected, setSelected] = useState<string | null>(null);
  const names = new Map(view.scaled.groups.flatMap((g) => g.rows.map((r) => [r.ingredient.id, r.ingredient.name] as const)));
  const selectedSteps = new Set((selected && threads.get(selected)?.map((s) => s.id)) || []);

  const jacket = !recipe.photoUrl;
  const options = !starter && !post && !recipe.deleted && isAuthor && (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11 shrink-0 text-current hover:bg-black/10 hover:text-current" aria-label="Recipe options"><MoreVertical aria-hidden /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuItem asChild><Link href={`${href}/edit`}>Edit recipe</Link></DropdownMenuItem>
        {otherCookbooks.length > 0 && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Move to cookbook</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              {otherCookbooks.map((c) => <DropdownMenuItem key={c.id} onSelect={() => onMove(c)}>{c.title}</DropdownMenuItem>)}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        {recipe.published ? (
          <DropdownMenuItem onSelect={onUnpublish}>Stop sharing</DropdownMenuItem>
        ) : WORLD_OPEN && (
          <DropdownMenuItem asChild><Link href={`${href}/share`}>Share with the world</Link></DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>Delete recipe</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  // On a jacket the action takes the cloth's own colours, inverted, so it reads on every cloth.
  const onCloth = jacket ? 'bg-[var(--cloth-ink)] text-[var(--cloth)] hover:bg-[var(--cloth-ink)]/90' : undefined;
  const action = starter ? (
    <Button className={cn('h-12 w-full px-8 text-base sm:w-auto', onCloth)} disabled={saving} onClick={onSaveStarter}>
      <BookmarkPlus aria-hidden className="size-5!" />{saving ? 'Saving…' : 'Save to my cookbook'}
    </Button>
  ) : !recipe.deleted ? (
    <Button asChild className={cn('h-12 w-full px-8 text-base sm:w-auto', onCloth)}>
      <Link href={`/cook/${encodeURIComponent(recipe.id)}`}><ChefHat aria-hidden className="size-5!" />Start cooking</Link>
    </Button>
  ) : null;

  return (
    <article>
      {/* The spread: a jacket-coloured header for photo-less recipes; title beside the photo otherwise. */}
      <header
        data-cloth={jacket ? clothFor(recipe) : undefined}
        className={cn(
          'mb-10 lg:mb-14',
          jacket ? 'jacket -mx-4 -mt-5 flex-col px-5 pt-8 pb-7 sm:mx-0 sm:mt-0 sm:rounded-xl sm:px-10 sm:pt-12 sm:pb-10' : 'grid gap-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-center lg:gap-12',
        )}
      >
        {!jacket && <img src={post ? thumbUrl(recipe.photoUrl!, 1200) : recipe.photoUrl} alt="" className="aspect-[4/3] w-full rounded-lg object-cover lg:order-2" />}
        <div className="min-w-0">
          <div className="flex items-start gap-2">
            <h1 tabIndex={-1} className="min-w-0 flex-1 font-heading text-[2.5rem] leading-[1.04] tracking-tight wrap-anywhere outline-none sm:text-6xl">{recipe.title}</h1>
            {options}
          </div>
          {recipe.riddle && (
            <p className={cn('mt-4 max-w-xl text-lg leading-relaxed whitespace-pre-line italic', jacket ? 'opacity-85' : 'text-muted-foreground')}>{recipe.riddle}</p>
          )}
          <MetaLine recipe={recipe} extra={starter ? 'From the Sagebook kitchen' : cookbookTitle} className={cn('mt-5 text-base', jacket && 'text-current opacity-85')} />
          {origin && <p className="mt-2 text-sm">Adapted from <a href={origin.url} target="_blank" rel="noopener noreferrer" className="underline wrap-anywhere">{origin.site}</a></p>}
          {recipe.forkedFrom && <ForkCredit from={recipe.forkedFrom} className="mt-2" />}
          {post && <Byline post={post} className="mt-3 max-w-full" />}
          {post && isAuthor && <p className="mt-1"><Link href={href} className="inline-flex min-h-11 items-center text-sm underline">This is yours. Open it in your cookbook</Link></p>}
          {recipe.published && WORLD_OPEN && (
            <p className="mt-1">
              <Link href={`/world/${encodeURIComponent(recipe.id)}`} className={cn('inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold hover:underline', !jacket && 'text-sage')}><Globe aria-hidden className="size-4" />Shared with the world</Link>
            </p>
          )}
          {action && (
            <div className="mt-7 flex flex-wrap gap-3">
              {action}
              {post && !isAuthor && <SaveCopyButton post={post} cookbooks={cookbooks} className={cn('h-12 w-full px-6 text-base sm:w-auto', jacket && 'border-current bg-transparent text-current hover:bg-black/10 hover:text-current')} />}
            </div>
          )}
          {post && <LikeBar post={post} />}
          {starter && <p className={cn('mt-3 text-sm', jacket ? 'opacity-80' : 'text-muted-foreground')}>Saving makes your own copy to edit and cook hands‑free.</p>}
        </div>
      </header>

      {post?.hidden && (
        <div role="status" className="tone-note mb-6 rounded-lg p-3" data-tone="pink">
          <p>A moderator hid this recipe, so only you can see this page. If you think that's a mistake, write to <Contact />.</p>
        </div>
      )}

      {recipe.deleted && (
        <div role="status" className="tone-note mb-6 rounded-lg p-3" data-tone="pink">
          <p>This recipe is deleted.</p>
          <Button className="mt-2 h-11" onClick={onRestore}>Restore recipe</Button>
        </div>
      )}

      <ThreadBoard selected={selected} steps={selectedSteps}>
        <div className="gap-14 xl:grid xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <section aria-labelledby="ingredients-heading" className="mb-12">
            <Scaler recipe={recipe} view={view} />
            <h2 id="ingredients-heading" className="mt-10 mb-1 font-heading text-3xl tracking-tight">Ingredients</h2>
            <p className="mb-3 text-sm text-muted-foreground">Tap a dot to see which steps use it.</p>
            {view.scaled.groups.length === 0 && <p className="text-muted-foreground">No ingredients yet.</p>}
            {view.scaled.groups.map((g) => (
              <div key={g.id} className="mb-5">
                {view.scaled.groups.length > 1 && <h3 className="mt-4 mb-1 text-sm font-bold text-muted-foreground">{g.name}</h3>}
                <ul>
                  {g.rows.map((row) => (
                    <IngredientLine
                      key={row.ingredient.id}
                      row={row}
                      factor={view.scaled.factor}
                      steps={threads.get(row.ingredient.id) ?? []}
                      selected={selected === row.ingredient.id}
                      onSelect={() => setSelected(selected === row.ingredient.id ? null : row.ingredient.id)}
                    />
                  ))}
                </ul>
              </div>
            ))}
          </section>

          <section aria-labelledby="method-heading">
            <h2 id="method-heading" className="mb-6 font-heading text-3xl tracking-tight">Method</h2>
            <div className="space-y-7">
              <RecipeBlocks recipe={recipe} highlight={selected ? { steps: selectedSteps, name: names.get(selected) ?? '' } : undefined} />
            </div>
          </section>
        </div>
      </ThreadBoard>
    </article>
  );
}

/**
 * Draws the selected ingredient's threads: from its pin to the pin on each step that uses it.
 * Pure decoration (aria-hidden); the same links are in the row's "Used in" text.
 */
function ThreadBoard({ selected, steps, children }: { selected: string | null; steps: Set<string>; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<string[]>([]);
  const key = [...steps].join();

  useLayoutEffect(() => {
    const board = ref.current;
    if (!board || !selected) return setPaths([]);
    const measure = () => {
      const box = board.getBoundingClientRect();
      const centre = (el: Element | null) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
      };
      const pin = board.querySelector(`[data-pin="${CSS.escape(selected)}"]`);
      const from = centre(pin);
      if (!pin || !from) return setPaths([]);
      const row = pin.closest('li')!.getBoundingClientRect();
      const rule = { x: row.right - box.left, y: row.bottom - box.top - 1 };
      setPaths(
        [...steps].flatMap((id) => {
          const to = centre(board.querySelector(`[data-step-pin="${CSS.escape(id)}"]`));
          if (!to) return [];
          // Same column (phones): the thread hangs down the left margin. Side by side: it swings across.
          if (Math.abs(to.x - from.x) < 40) {
            const bow = Math.min(18, Math.abs(to.y - from.y) / 8);
            return `M${from.x} ${from.y} C${from.x - bow} ${from.y + (to.y - from.y) / 3}, ${to.x - bow} ${to.y - (to.y - from.y) / 3}, ${to.x} ${to.y}`;
          }
          // Down to the row's rule and along it, so the thread never covers the ingredient's own words.
          const mid = (rule.x + to.x) / 2;
          return `M${from.x} ${from.y} L${from.x} ${rule.y} L${rule.x} ${rule.y} C${mid} ${rule.y}, ${mid} ${to.y}, ${to.x} ${to.y}`;
        }),
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(board);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands in for the steps set
  }, [selected, key]);

  return (
    <div ref={ref} className="relative">
      {children}
      {paths.length > 0 && (
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
          {paths.map((d, i) => <path key={`${selected}-${i}`} d={d} pathLength={1} className="thread-path" style={{ '--len': 1 } as CSSProperties} />)}
        </svg>
      )}
    </div>
  );
}

function Scaler({ recipe, view }: { recipe: Recipe; view: ReturnType<typeof useScalerView> }) {
  const tags = recipeTasteTags(recipe);
  const [typed, setTyped] = useState<string | null>(null);
  const [note, setNote] = useState('');
  // The Sage shows its work on one ingredient whose amount didn't simply multiply.
  const example = view.scaled.factor !== 1
    ? view.scaled.groups.flatMap((g) => g.rows).find((r) => r.changed && r.ingredient.scaleMode !== 'linear' && r.ingredient.qty !== null)
    : undefined;

  const commitTyped = () => {
    if (typed === null) return;
    const n = Number(typed);
    if (Number.isFinite(n) && n >= MIN_SERVINGS && n <= MAX_SERVINGS) {
      view.setServings(n);
      setNote('');
    } else setNote(`Servings must be between ${MIN_SERVINGS} and ${MAX_SERVINGS}.`);
    setTyped(null);
  };

  return (
    <div className="sage-note p-4">
      <p className="sage-label mb-3 flex items-center gap-2"><LogoMark className="size-4" />Servings, scaled by the Sage</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" className="size-11 rounded-full border-sage bg-transparent text-sage hover:bg-sage hover:text-sage-foreground" aria-label="Fewer servings" disabled={view.servings <= MIN_SERVINGS} onClick={() => view.setServings(view.servings - 1)}><Minus aria-hidden /></Button>
        <label htmlFor="servings" className="sr-only">Servings</label>
        <Input
          id="servings"
          inputMode="numeric"
          className="h-11 w-20 border-sage/50 bg-card text-center text-xl font-bold"
          value={typed ?? String(view.servings)}
          onChange={(e) => setTyped(e.target.value)}
          onBlur={commitTyped}
          onKeyDown={(e) => e.key === 'Enter' && commitTyped()}
        />
        <Button variant="outline" size="icon" className="size-11 rounded-full border-sage bg-transparent text-sage hover:bg-sage hover:text-sage-foreground" aria-label="More servings" disabled={view.servings >= MAX_SERVINGS} onClick={() => view.setServings(view.servings + 1)}><Plus aria-hidden /></Button>
        <span className="ml-1 text-sm font-semibold text-sage" aria-live="polite">
          servings · {factorText(view.scaled.factor)}
        </span>
      </div>
      {view.servings <= MIN_SERVINGS && <p className="mt-1 text-xs text-muted-foreground">Can't go below 1 serving.</p>}
      {note && <p role="alert" className="mt-1 text-sm text-destructive">{note}</p>}
      {example && (
        <p className="mt-3 text-sm leading-relaxed font-semibold text-sage">
          {example.ingredient.name.split(',')[0]}: {example.base} → {example.amount} ({MODE_INFO[example.ingredient.scaleMode].label.toLowerCase()}).
          <span className="block font-normal text-muted-foreground">Salt, spices and leavening scale gently so bigger batches aren't over-seasoned.</span>
        </p>
      )}

      {tags.length > 0 && (
        <details className="mt-3 border-t border-sage/30 pt-1">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-sage"><ChevronDown aria-hidden className="size-4" /> Adjust taste</summary>
          <div className="mt-2 space-y-4">
            {tags.map((tag) => {
              const value = view.taste[tag] ?? 1;
              const index = Math.max(0, TASTE_STEPS.findIndex((s) => s.value === value));
              return (
                <div key={tag}>
                  <div className="mb-2 flex justify-between text-sm"><span id={`taste-${tag}`}>{TASTE_LABELS[tag]}</span><span className="font-semibold">{TASTE_STEPS[index]!.label}</span></div>
                  <Slider
                    aria-labelledby={`taste-${tag}`}
                    aria-valuetext={TASTE_STEPS[index]!.label}
                    min={0}
                    max={TASTE_STEPS.length - 1}
                    step={1}
                    value={[index]}
                    onValueChange={([i]) => view.setTaste(tag, TASTE_STEPS[i ?? 2]!.value)}
                  />
                </div>
              );
            })}
            <Button variant="ghost" className="h-11" onClick={view.resetTaste}>Reset taste</Button>
          </div>
        </details>
      )}
    </div>
  );
}

function IngredientLine({ row, factor, steps, selected, onSelect }: { row: ScaledRow; factor: number; steps: StepRef[]; selected: boolean; onSelect: () => void }) {
  const { ingredient: i } = row;
  const nonLinear = i.scaleMode !== 'linear' && i.qty !== null;
  const used = steps.length > 0;
  return (
    <li className="border-b border-border py-1.5 last:border-b-0">
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={onSelect}
          aria-pressed={selected}
          aria-label={`Steps that use ${i.name}`}
          className="-ml-3 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-accent"
        >
          <span data-pin={i.id} data-state={used ? undefined : 'unused'} className={cn('pin-head transition-transform', selected && 'scale-125 ring-4 ring-paprika/20')} />
        </button>
        <span className="min-w-0 flex-1 py-2.5 text-[1.0625rem] leading-snug break-words">
          <span className={cn('font-bold', row.changed && 'text-paprika')}>{row.amount}</span>
          {row.changed && i.qty !== null && <s className="ml-1 text-xs text-muted-foreground"><span className="sr-only">was </span>{row.base}</s>}{' '}
          {i.name}
          {nonLinear && <span className="ml-1.5 rounded-full border border-sage/40 px-1.5 text-xs text-sage">{MODE_INFO[i.scaleMode].label}</span>}
          {row.roundedFrom && <span className="block text-xs text-muted-foreground">rounded from {row.roundedFrom}</span>}
        </span>
        {i.qty !== null && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="size-11 shrink-0 text-muted-foreground" aria-label={`Why ${row.amount} ${i.name}?`}><Info aria-hidden /></Button>
            </PopoverTrigger>
            <PopoverContent className="text-sm">
              <p className="sage-label">{MODE_INFO[i.scaleMode].label}</p>
              <p className="mt-1">{MODE_INFO[i.scaleMode].meaning}.</p>
              <p className="mt-2 font-semibold">{row.base} {factorText(factor)} → {row.amount}</p>
            </PopoverContent>
          </Popover>
        )}
      </div>
      {selected && (
        <p className="mb-1 ml-9 flex flex-wrap items-center gap-1.5 text-sm" aria-live="polite">
          {used ? (
            <>
              Used in
              {steps.map((s) => (
                <a key={s.id} href={`#step-${s.id}`} className="tone-note inline-flex min-h-9 items-center rounded-full px-2.5 font-semibold" data-tone="pink">
                  Step {s.number}
                </a>
              ))}
            </>
          ) : (
            <span className="text-muted-foreground">Not used in any step yet.</span>
          )}
        </p>
      )}
    </li>
  );
}

/** Steps, videos, notes and taste tips in recipe order. `highlight` marks the steps one ingredient is used in. */
export function RecipeBlocks({ recipe, highlight }: { recipe: Recipe; highlight?: { steps: Set<string>; name: string } }) {
  let stepNo = 0;
  return (
    <>
      {recipe.blocks.map((b) => {
        switch (b.type) {
          case 'step': {
            stepNo += 1;
            const lit = highlight?.steps.has(b.id);
            return (
              <div key={b.id} id={`step-${b.id}`} className="grid scroll-mt-24 grid-cols-[2.75rem_minmax(0,1fr)] gap-x-2">
                <h3 className="row-span-3 flex flex-col items-start gap-2">
                  <span className={cn('font-heading text-3xl leading-none', lit ? 'text-paprika' : 'text-muted-foreground')}><span className="sr-only">Step </span>{stepNo}</span>
                  <span data-step-pin={b.id} aria-hidden className={cn('pin-head ml-1 size-2.5!', !lit && 'opacity-0')} />
                </h3>
                {lit && <span className="tone-note mb-1 w-fit rounded-full px-2 text-xs font-semibold" data-tone="pink">{highlight!.name.split(',')[0]}</span>}
                <p className="text-[1.0625rem] leading-relaxed whitespace-pre-wrap">{b.text}</p>
                {b.timerSeconds && <p className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full border border-sage/40 bg-sage-tint px-2.5 py-0.5 text-sm font-semibold text-sage"><TimerIcon aria-hidden className="size-4" /> {clockText(b.timerSeconds)} timer</p>}
              </div>
            );
          }
          case 'video_clip':
            return <VideoClip key={b.id} clip={b} />;
          case 'note':
            return <p key={b.id} className="tone-note rounded-lg p-4 whitespace-pre-wrap" data-tone="yellow">{b.text}</p>;
          case 'taste_tip':
            return (
              <aside key={b.id} className="tone-note rounded-lg p-4" data-tone="green">
                <span className="font-bold">Taste tip: </span>{b.text}
              </aside>
            );
          default:
            return null;
        }
      })}
    </>
  );
}

/** Click-to-load facade: YouTube isn't contacted until the cook asks for the video. */
function VideoClip({ clip }: { clip: VideoClipBlock }) {
  const online = useOnline();
  const [playing, setPlaying] = useState(false);
  if (!online && !playing) return <p className="rounded-lg border p-3 text-muted-foreground">Video needs a connection.</p>;
  if (playing) {
    const params = new URLSearchParams({ autoplay: '1', ...(clip.startTime !== undefined && { start: String(clip.startTime) }), ...(clip.endTime !== undefined && { end: String(clip.endTime) }) });
    return (
      <iframe
        className="aspect-video w-full rounded-lg"
        src={`https://www.youtube-nocookie.com/embed/${clip.youtubeId}?${params}`}
        title="Recipe video"
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    );
  }
  return (
    <button type="button" onClick={() => setPlaying(true)} className="relative block w-full overflow-hidden rounded-lg" aria-label={`Play video${clip.startTime ? ` from ${clockText(clip.startTime)}` : ''}`}>
      <img src={`https://i.ytimg.com/vi/${clip.youtubeId}/hqdefault.jpg`} alt="" className="aspect-video w-full object-cover" loading="lazy" />
      <span className="absolute inset-0 flex items-center justify-center"><span className="rounded-full bg-black/70 p-4 text-white"><Play aria-hidden /></span></span>
    </button>
  );
}
