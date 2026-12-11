import { ChevronDown, Info, Minus, MoreVertical, Play, Plus, Timer as TimerIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from '@/components/Link';
import { toastCommit, toastError } from '@/components/notify';
import { PageTitle } from '@/components/PageTitle';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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
      <>
        <PageTitle>Recipe not found</PageTitle>
        <Link href="/" className="inline-flex min-h-11 items-center underline">Go to your cookbook</Link>
      </>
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

  return (
    <article>
      <PageTitle
        actions={
          !recipe.deleted && isAuthor ? (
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
                <DropdownMenuItem variant="destructive" onSelect={onDelete}>Delete recipe</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : undefined
        }
      >
        {recipe.title}
      </PageTitle>

      {recipe.deleted && (
        <div role="status" className="mb-4 rounded-md border p-3">
          <p>This recipe is deleted.</p>
          <Button className="mt-2 h-11" onClick={onRestore}>Restore recipe</Button>
        </div>
      )}

      <p className="mb-4 text-muted-foreground">
        {totalMinutes(recipe)} min · {recipe.baseServings} servings{cookbookTitle ? ` · ${cookbookTitle}` : ''}
      </p>
      {recipe.photoUrl && <img src={recipe.photoUrl} alt="" className="mb-4 max-h-80 w-full rounded-lg object-cover" />}

      {!recipe.deleted && (
        <Button asChild className="mb-6 h-12 w-full text-base sm:w-auto sm:px-8">
          <Link href={`/cook/${encodeURIComponent(recipe.id)}`}>Start cooking</Link>
        </Button>
      )}

      <div className="gap-8 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-labelledby="ingredients-heading" className="mb-8 lg:sticky lg:top-4 lg:self-start">
          <Scaler recipe={recipe} view={view} />
          <h2 id="ingredients-heading" className="mt-6 mb-2 text-lg font-semibold">Ingredients</h2>
          {view.scaled.groups.length === 0 && <p className="text-muted-foreground">No ingredients yet.</p>}
          {view.scaled.groups.map((g) => (
            <div key={g.id} className="mb-4">
              {view.scaled.groups.length > 1 && <h3 className="mb-1 font-medium">{g.name}</h3>}
              <ul className="space-y-1">
                {g.rows.map((row) => <IngredientLine key={row.ingredient.id} row={row} factor={view.scaled.factor} />)}
              </ul>
            </div>
          ))}
        </section>

        <section aria-label="Method" className="space-y-4">
          <RecipeBlocks recipe={recipe} />
        </section>
      </div>
    </article>
  );
}

function Scaler({ recipe, view }: { recipe: Recipe; view: ReturnType<typeof useScalerView> }) {
  const tags = recipeTasteTags(recipe);
  const [typed, setTyped] = useState<string | null>(null);
  const [note, setNote] = useState('');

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
    <div className="rounded-lg border p-3">
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" className="size-11" aria-label="Fewer servings" disabled={view.servings <= MIN_SERVINGS} onClick={() => view.setServings(view.servings - 1)}><Minus aria-hidden /></Button>
        <label htmlFor="servings" className="sr-only">Servings</label>
        <Input
          id="servings"
          inputMode="numeric"
          className="h-11 w-20 text-center text-lg font-semibold"
          value={typed ?? String(view.servings)}
          onChange={(e) => setTyped(e.target.value)}
          onBlur={commitTyped}
          onKeyDown={(e) => e.key === 'Enter' && commitTyped()}
        />
        <Button variant="outline" size="icon" className="size-11" aria-label="More servings" disabled={view.servings >= MAX_SERVINGS} onClick={() => view.setServings(view.servings + 1)}><Plus aria-hidden /></Button>
        <span className="ml-1" aria-live="polite">servings · <span className="font-mono">{factorText(view.scaled.factor)}</span></span>
      </div>
      {view.servings <= MIN_SERVINGS && <p className="mt-1 text-xs text-muted-foreground">Can't go below 1 serving.</p>}
      {note && <p role="alert" className="mt-1 text-sm text-destructive">{note}</p>}
      {view.scaled.hasNonLinear && view.scaled.factor !== 1 && (
        <p className="mt-2 text-sm text-muted-foreground">Salt, spices and leavening scale gently so bigger batches aren't over-seasoned.</p>
      )}

      {tags.length > 0 && (
        <details className="mt-3">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-medium"><ChevronDown aria-hidden className="size-4" /> Adjust taste</summary>
          <div className="mt-2 space-y-4">
            {tags.map((tag) => {
              const value = view.taste[tag] ?? 1;
              const index = Math.max(0, TASTE_STEPS.findIndex((s) => s.value === value));
              return (
                <div key={tag}>
                  <div className="mb-2 flex justify-between text-sm"><span id={`taste-${tag}`}>{TASTE_LABELS[tag]}</span><span>{TASTE_STEPS[index]!.label}</span></div>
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

function IngredientLine({ row, factor }: { row: ScaledRow; factor: number }) {
  const { ingredient: i } = row;
  const nonLinear = i.scaleMode !== 'linear' && i.qty !== null;
  return (
    <li className="flex items-start gap-2">
      <span className="min-w-0 flex-1 break-words">
        <span className={row.changed ? 'font-semibold' : undefined}>{row.amount}</span> {i.name}
        {nonLinear && <span className="ml-1 rounded bg-muted px-1.5 text-xs">{MODE_INFO[i.scaleMode].label}</span>}
        {row.roundedFrom && <span className="block text-xs text-muted-foreground">rounded from {row.roundedFrom}</span>}
      </span>
      {i.qty !== null && (
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label={`Why ${row.amount} ${i.name}?`}><Info aria-hidden /></Button>
          </PopoverTrigger>
          <PopoverContent className="text-sm">
            <p className="font-medium">{MODE_INFO[i.scaleMode].label}</p>
            <p className="text-muted-foreground">{MODE_INFO[i.scaleMode].meaning}.</p>
            <p className="mt-2">Recipe amount: {row.base}. Scaled {factorText(factor)} → {row.amount}.</p>
          </PopoverContent>
        </Popover>
      )}
    </li>
  );
}

/** Steps, videos, notes and taste tips in recipe order. */
export function RecipeBlocks({ recipe }: { recipe: Recipe }) {
  let stepNo = 0;
  return (
    <>
      {recipe.blocks.map((b) => {
        switch (b.type) {
          case 'step':
            stepNo += 1;
            return (
              <div key={b.id}>
                <h3 className="font-semibold">Step {stepNo}</h3>
                <p className="whitespace-pre-wrap">{b.text}</p>
                {b.timerSeconds && <p className="mt-1 inline-flex items-center gap-1 text-sm text-muted-foreground"><TimerIcon aria-hidden className="size-4" /> {clockText(b.timerSeconds)} timer</p>}
              </div>
            );
          case 'video_clip':
            return <VideoClip key={b.id} clip={b} />;
          case 'note':
            return <p key={b.id} className="whitespace-pre-wrap rounded-md bg-muted p-3">{b.text}</p>;
          case 'taste_tip':
            return (
              <aside key={b.id} className="rounded-md border-l-4 border-amber-500 bg-amber-50 p-3 italic dark:bg-amber-950">
                <span className="not-italic font-medium">Taste tip: </span>{b.text}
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
