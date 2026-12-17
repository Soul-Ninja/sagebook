import { ChefHat, ChevronDown, Info, Minus, MoreVertical, Play, Plus, Timer as TimerIcon } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from '@/components/Link';
import { toastCommit, toastError } from '@/components/notify';
import { PageTitle } from '@/components/PageTitle';
import { Dial } from '@/components/shell/SageRings';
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
import { useScalerView } from '@/hooks/useScalerView';
import { clockText } from '@/lib/editor';
import { totalMinutes } from '@/lib/home';
import { factorText, MAX_SERVINGS, MIN_SERVINGS, MODE_INFO, recipeTasteTags, TASTE_LABELS, TASTE_STEPS, type ScaledRow } from '@/lib/scaling';
import { ingredientThreads, type StepRef } from '@/lib/threads';
import { cn } from '@/lib/utils';
import { deleteRecipe, moveRecipe, restoreRecipe } from '@/services/recipes';
import type { Recipe, VideoClipBlock } from '@/types/recipe';

export default function RecipeDetail({ recipeId }: { recipeId: string }) {
  const { recipe, status } = useRecipe(recipeId);
  if (status === 'loading') {
    return (
      <div aria-label="Loading the recipe" className="space-y-3">
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-40" />
      </div>
    );
  }
  if (!recipe) {
    // Same message for missing and not-yours: no existence leak.
    return (
      <div className="index-card px-4 pt-7 pb-6 sm:px-8">
        <PageTitle>Recipe not found</PageTitle>
        <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">Go to your cookbook</Link>
      </div>
    );
  }
  return <Detail recipe={recipe} />;
}

function Detail({ recipe }: { recipe: Recipe }) {
  const user = useUser();
  const { cookbooks } = useCookbooks(user.uid);
  const view = useScalerView(recipe);
  const href = `/r/${encodeURIComponent(recipe.id)}`;
  const otherCookbooks = cookbooks.filter((c) => c.id !== recipe.cookbookId);
  const cookbookTitle = cookbooks.find((c) => c.id === recipe.cookbookId)?.title;
  const isAuthor = recipe.authorId === user.uid;

  const onDelete = async () => {
    try {
      const result = await deleteRecipe(recipe.id);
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

  return (
    <article className="index-card relative px-4 pt-8 pb-10 sm:px-10 lg:px-14">
      {!recipe.deleted && isAuthor && (
        <div className="absolute top-3 right-6">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-11" aria-label="Recipe options"><MoreVertical aria-hidden /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild><Link href={`${href}/edit`}>Edit recipe</Link></DropdownMenuItem>
              {otherCookbooks.length > 0 && (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>Move to cookbook</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    {otherCookbooks.map((c) => <DropdownMenuItem key={c.id} onSelect={() => onMove(c)}>{c.title}</DropdownMenuItem>)}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={onDelete}>Delete recipe</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {/* The recipe's own page: a drawn title over a faint analysis ring, its rhyme beneath, as a magic recipe book writes it. */}
      <header className="relative mb-6 px-8 text-center">
        <Dial size={260} className="pointer-events-none absolute top-1/2 left-1/2 -z-0 -translate-x-1/2 -translate-y-1/2 text-[#8d87a6] opacity-25" />
        <h1 tabIndex={-1} className="relative font-heading text-4xl leading-[1.05] font-bold wrap-anywhere outline-none sm:text-5xl">{recipe.title}</h1>
        {recipe.riddle && (
          <p className="relative mx-auto mt-4 max-w-md font-hand-caps text-lg leading-snug whitespace-pre-line text-sig-violet">{recipe.riddle}</p>
        )}
        <p className="tabular relative mt-4 text-sm text-muted-foreground">
          <span className="whitespace-nowrap">{totalMinutes(recipe)} min</span> · <span className="whitespace-nowrap">serves {recipe.baseServings}</span>{cookbookTitle ? <span> · {cookbookTitle}</span> : null}
        </p>
      </header>
      <div aria-hidden className="index-card-rule mb-6" />

      {recipe.deleted && (
        <div role="status" className="sticky-note mb-4 p-3" data-tone="pink">
          <p>This recipe is deleted.</p>
          <Button className="mt-2 h-11" onClick={onRestore}>Restore recipe</Button>
        </div>
      )}

      {!recipe.deleted && (
        <div className="mb-8 flex justify-center">
          <Button asChild className="h-12 w-full text-base sm:w-auto sm:px-10">
            <Link href={`/cook/${encodeURIComponent(recipe.id)}`}><ChefHat aria-hidden className="size-5!" />Start cooking</Link>
          </Button>
        </div>
      )}
      {recipe.photoUrl && <img src={recipe.photoUrl} alt="" className="mb-8 max-h-80 w-full object-cover shadow-md" />}

      <ThreadBoard selected={selected} steps={selectedSteps}>
        <div className="gap-12 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <section aria-labelledby="ingredients-heading" className="mb-10">
            <Scaler recipe={recipe} view={view} />
            <h2 id="ingredients-heading" className="mt-8 mb-1 font-hand-caps text-2xl">Ingredients:</h2>
            <p className="mb-3 text-sm text-muted-foreground">Tap a diamond to see which steps use it.</p>
            {view.scaled.groups.length === 0 && <p className="text-muted-foreground">No ingredients yet.</p>}
            {view.scaled.groups.map((g) => (
              <div key={g.id} className="mb-5">
                {view.scaled.groups.length > 1 && <h3 className="mb-1 font-hand-caps text-lg text-muted-foreground">{g.name}</h3>}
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
            <h2 id="method-heading" className="mb-4 font-hand-caps text-2xl">Directions:</h2>
            <div className="space-y-6">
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
    <div className="hud-panel sage-note bg-[#10262e]! p-3 sm:p-4">
      <p className="sage-label mb-2">《Sage》 Servings</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" className="size-11 rounded-full border-sage bg-transparent text-sage hover:bg-sage hover:text-sage-foreground" aria-label="Fewer servings" disabled={view.servings <= MIN_SERVINGS} onClick={() => view.setServings(view.servings - 1)}><Minus aria-hidden /></Button>
        <label htmlFor="servings" className="sr-only">Servings</label>
        <Input
          id="servings"
          inputMode="numeric"
          className="h-11 w-20 border-sage/50 bg-[#0d1219] text-center font-mono text-xl font-semibold"
          value={typed ?? String(view.servings)}
          onChange={(e) => setTyped(e.target.value)}
          onBlur={commitTyped}
          onKeyDown={(e) => e.key === 'Enter' && commitTyped()}
        />
        <Button variant="outline" size="icon" className="size-11 rounded-full border-sage bg-transparent text-sage hover:bg-sage hover:text-sage-foreground" aria-label="More servings" disabled={view.servings >= MAX_SERVINGS} onClick={() => view.setServings(view.servings + 1)}><Plus aria-hidden /></Button>
        <span className="ml-1 font-mono text-sm text-sage" aria-live="polite">
          servings · {factorText(view.scaled.factor)}
        </span>
      </div>
      {view.servings <= MIN_SERVINGS && <p className="mt-1 text-xs text-muted-foreground">Can't go below 1 serving.</p>}
      {note && <p role="alert" className="mt-1 text-sm text-destructive">{note}</p>}
      {example && (
        <p className="mt-3 font-mono text-sm leading-relaxed text-sage">
          {example.ingredient.name.split(',')[0]}: {example.base} → {example.amount} ({MODE_INFO[example.ingredient.scaleMode].label.toLowerCase()}).
          <span className="block font-sans text-muted-foreground">Salt, spices and leavening scale gently so bigger batches aren't over-seasoned.</span>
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
                  <div className="mb-2 flex justify-between text-sm"><span id={`taste-${tag}`}>{TASTE_LABELS[tag]}</span><span className="font-mono">{TASTE_STEPS[index]!.label}</span></div>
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
          <span data-pin={i.id} data-state={used ? undefined : 'unused'} className={cn('pin-head transition-transform', selected && 'scale-125 ring-4 ring-pin/20')} />
        </button>
        <span className="min-w-0 flex-1 py-2.5 font-hand text-xl leading-snug break-words">
          <span className={cn('font-hand text-xl leading-none', row.changed && 'text-pin')}>{row.amount}</span>
          {row.changed && i.qty !== null && <s className="ml-1 font-mono text-xs text-muted-foreground"><span className="sr-only">was </span>{row.base}</s>}{' '}
          {i.name}
          {nonLinear && <span className="ml-1.5 rounded-sm border border-sage/40 px-1 text-xs text-sage">{MODE_INFO[i.scaleMode].label}</span>}
          {row.roundedFrom && <span className="block text-xs text-muted-foreground">rounded from {row.roundedFrom}</span>}
        </span>
        {i.qty !== null && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="size-11 shrink-0 text-muted-foreground" aria-label={`Why ${row.amount} ${i.name}?`}><Info aria-hidden /></Button>
            </PopoverTrigger>
            <PopoverContent className="sage-note text-sm">
              <p className="sage-label">{MODE_INFO[i.scaleMode].label}</p>
              <p className="mt-1">{MODE_INFO[i.scaleMode].meaning}.</p>
              <p className="mt-2 font-mono">{row.base} {factorText(factor)} → {row.amount}</p>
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
                <a key={s.id} href={`#step-${s.id}`} className="sticky-note inline-flex min-h-9 items-center rounded-sm px-2 font-semibold" data-tone="pink">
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
              <div key={b.id} id={`step-${b.id}`} className="scroll-mt-24">
                <h3 className="flex flex-wrap items-center gap-2 font-hand-caps text-lg text-muted-foreground">
                  <span data-step-pin={b.id} aria-hidden className={cn('pin-head size-2.5!', !lit && 'opacity-30 grayscale')} />
                  <span><span className="sr-only">Step </span>{stepNo})</span>
                  {lit && <span className="sticky-note rounded-sm px-1.5 font-sans text-xs font-semibold" data-tone="pink">{highlight!.name.split(',')[0]}</span>}
                </h3>
                <p className="mt-0.5 pl-5 font-hand text-xl leading-snug whitespace-pre-wrap">{b.text}</p>
                {b.timerSeconds && <p className="mt-2 ml-5 inline-flex items-center gap-1.5 rounded-sm border border-sage/40 bg-sage-tint px-2 py-0.5 font-mono text-sm text-sage"><TimerIcon aria-hidden className="size-4" /> {clockText(b.timerSeconds)} timer</p>}
              </div>
            );
          }
          case 'video_clip':
            return <VideoClip key={b.id} clip={b} />;
          case 'note':
            return <p key={b.id} className="sticky-note p-3 font-hand text-lg whitespace-pre-wrap" data-tone="yellow">{b.text}</p>;
          case 'taste_tip':
            return (
              <aside key={b.id} className="sticky-note p-3 font-hand text-lg" data-tone="green">
                <span className="font-sans font-semibold not-italic">Taste tip: </span>{b.text}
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
  if (!online && !playing) return <p className="rounded-md border p-3 text-muted-foreground">Video needs a connection.</p>;
  if (playing) {
    const params = new URLSearchParams({ autoplay: '1', ...(clip.startTime !== undefined && { start: String(clip.startTime) }), ...(clip.endTime !== undefined && { end: String(clip.endTime) }) });
    return (
      <iframe
        className="aspect-video w-full rounded-md"
        src={`https://www.youtube-nocookie.com/embed/${clip.youtubeId}?${params}`}
        title="Recipe video"
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    );
  }
  return (
    <button type="button" onClick={() => setPlaying(true)} className="relative block w-full overflow-hidden rounded-md" aria-label={`Play video${clip.startTime ? ` from ${clockText(clip.startTime)}` : ''}`}>
      <img src={`https://i.ytimg.com/vi/${clip.youtubeId}/hqdefault.jpg`} alt="" className="aspect-video w-full object-cover" loading="lazy" />
      <span className="absolute inset-0 flex items-center justify-center"><span className="rounded-full bg-black/70 p-4 text-white"><Play aria-hidden /></span></span>
    </button>
  );
}
