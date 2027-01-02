import { ChefHat, ChevronDown, Info, Minus, MoreVertical, Play, Plus, Timer as TimerIcon } from 'lucide-react';
import { Fragment, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { StepText } from '@/components/StepText';
import { Drips, fitWords, Lettering } from '@/components/Lettering';
import { Link } from '@/components/Link';
import { toastCommit, toastError } from '@/components/notify';
import { PageTitle } from '@/components/PageTitle';
import { ForkCredit, PostBar, SaveButton, SaveCopyButton } from '@/components/PostActions';
import { Replies } from '@/components/Replies';
import { groundOf, MetaLine } from '@/components/RecipeCard';
import { WorldIcon } from '@/components/shell/icons';
import { LogoMark } from '@/components/shell/Logo';
import { Sticker } from '@/components/Sticker';
import { clothFor, starterById } from '@/data/starters';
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
import { useRecipe, useRecipes } from '@/hooks/useCookbook';
import { useCookbooks } from '@/hooks/useCookbooks';
import { useLibraryRecipe } from '@/hooks/useLibrary';
import { useOnline } from '@/hooks/useOnline';
import { askNext } from '@/hooks/useSageChat';
import { navigate } from '@/hooks/useRoute';
import { Contact } from '@/pages/Legal';
import { usePost } from '@/hooks/useWorld';
import { useScalerView } from '@/hooks/useScalerView';
import { clockText, lineOf } from '@/lib/editor';
import { bigPhoto, fromWikibooks, isCopyOf, isLibrary, libraryCopy, type Page } from '@/lib/library';
import { allIngredients, factorText, MAX_SERVINGS, MIN_SERVINGS, MODE_INFO, recipeTasteTags, TASTE_LABELS, TASTE_STEPS, type ScaledRow } from '@/lib/scaling';
import { scaleStep } from '@/lib/steps';
import { ingredientThreads, type StepRef } from '@/lib/threads';
import { stickerFor } from '@/lib/stickers';
import { cn } from '@/lib/utils';
import { swapsIn } from '@/lib/substitutes';
import { changesFor } from '@/lib/suggestions';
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
    <div aria-label="Loading the recipe" className="space-y-4 pt-10">
      <Skeleton className="h-24 w-2/3" />
      <Skeleton className="h-64" />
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
    <>
      <PageTitle sticker="core">Recipe not found</PageTitle>
      <p className="text-lg">Its cook may have stopped sharing it.</p>
      <Button asChild className="mt-5 h-12 justify-self-start px-6"><Link href="/world">Go to the World</Link></Button>
    </>
  );
}

function NotFound() {
  return (
    <>
      <PageTitle sticker="core">Recipe not found</PageTitle>
      <Button asChild className="h-12 justify-self-start px-6"><Link href="/recipes">Go to your recipes</Link></Button>
    </>
  );
}

/** /explore/:id: a recipe from the library or the Sagebook kitchen. Read, scale and cook it here; changing it makes the cook's own copy. */
export function LibraryDetail({ id }: { id: string }) {
  const starter = starterById(id);
  const { recipe, photo, status, retry } = useLibraryRecipe(isLibrary(id) ? id : '');
  if (starter) return <Detail recipe={starter} library={{}} />;
  if (!isLibrary(id) || status === 'missing') return <NotFound />;
  if (recipe) return <Detail recipe={recipe} library={{ photo }} />;
  if (status === 'loading') return <LoadingRecipe />;
  return (
    <>
      <PageTitle sticker="core">Couldn't open this recipe</PageTitle>
      <p className="text-lg">Check your connection and try again. Library recipes you have opened before also open offline.</p>
      <Button className="mt-5 h-12 justify-self-start px-6" onClick={retry}>Try again</Button>
    </>
  );
}

/** Who wrote a Wikibooks recipe and made its photo, and on what terms both may be used: its licence asks for this wherever the recipe is shown. */
function WikibooksCredit({ url, photo }: { url: string; photo?: Page['photo'] }) {
  const LINK = 'font-semibold underline';
  return (
    <p className="mt-14 max-w-2xl text-sm text-muted-foreground">
      Recipe from the <a href={url} target="_blank" rel="noopener noreferrer" className={LINK}>Wikibooks Cookbook</a>, by its contributors, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" className={LINK}>CC BY-SA 4.0</a>, laid out for Sagebook.
      {photo && <> Photo: <a href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(photo[0])}`} target="_blank" rel="noopener noreferrer" className={LINK}>{photo[1] || 'Wikimedia Commons'}</a>, {photo[2]}.</>}
    </p>
  );
}

/** `post`: the recipe is this public copy, `library`: a library recipe with its photo's maker. Neither can be changed here. */
function Detail({ recipe, library, post }: { recipe: Recipe; library?: { photo?: Page['photo'] }; post?: Post }) {
  const user = useUser();
  const { cookbooks } = useCookbooks(user.uid);
  const view = useScalerView(recipe);
  const href = `/r/${encodeURIComponent(recipe.id)}`;
  const otherCookbooks = cookbooks.filter((c) => c.id !== recipe.cookbookId);
  const cookbookTitle = cookbooks.find((c) => c.id === recipe.cookbookId)?.title;
  const isAuthor = recipe.authorId === user.uid;
  const wikibooks = fromWikibooks(recipe);
  const origin = post && !wikibooks && adaptedFrom(post.source);
  const own = useRecipes(user.uid);
  const isCopy = isCopyOf(recipe);
  const [asking, setAsking] = useState(false);

  const saveLibrary = async (cookbookId: string) => {
    const id = newRecipeId();
    return { id, result: await saveRecipe(libraryCopy(recipe, id, user.uid, cookbookId)) };
  };

  /** Opens the Sage beside the recipe. A library recipe becomes the cook's own copy first, so there is something of theirs to change. */
  const onAsk = async (question?: string) => {
    let id: string | undefined = recipe.id;
    if (library) {
      const copy = own.recipes.find((r) => !r.deleted && isCopy(r));
      id = copy?.id;
      if (!id) {
        const target = cookbooks.find((c) => c.id === `${user.uid}-default`) ?? cookbooks[0];
        if (!target) return toastError("Couldn't find a cookbook to save into. Try again in a moment.");
        setAsking(true);
        try {
          const saved = await saveLibrary(target.id);
          id = saved.id;
          toastCommit(saved.result, `Saved your own copy to ${target.title}`);
        } catch {
          setAsking(false);
          return toastError(`Couldn't save a copy of "${recipe.title}". Try again.`);
        }
      }
    }
    if (question) askNext(question);
    navigate(`/r/${encodeURIComponent(id)}/edit?sage`);
  };

  const onDelete = async () => {
    try {
      const result = await deleteRecipe(recipe);
      navigate('/recipes');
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

  const poster = !recipe.photoUrl;
  const cloth = poster ? clothFor(recipe) : 'sun';
  const options = !library && !post && !recipe.deleted && isAuthor && (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="mt-1 size-12 shrink-0" aria-label="Recipe options"><MoreVertical aria-hidden className="size-6! stroke-[3]" /></Button>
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
  const action = !recipe.deleted ? (
    <Button asChild className="h-14 w-full px-8 text-lg sm:w-auto">
      <Link href={`/cook/${encodeURIComponent(recipe.id)}`}><ChefHat aria-hidden className="size-5!" />Start cooking</Link>
    </Button>
  ) : null;

  return (
    <article className="bleed">
      {/* The poster, at full size: title lettered on its own ground, the dish as a sticker or framed photo. */}
      <header data-cloth={cloth} className={cn('band poster bleed mb-20 lg:mb-28', groundOf(cloth), cloth === 'ivory' && 'border-b-[3px]')}>
        <div className="relative z-20 grid gap-x-10 gap-y-8 pt-8 pb-10 sm:pt-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:items-center lg:pt-16 lg:pb-16">
          <div className="min-w-0">
            <div className="flex items-start gap-2">
              <div className="@container min-w-0 flex-1">
                <h1 tabIndex={-1} style={fitWords(recipe.title)} className={cn('display fit outline-none', recipe.title.length > 32 ? '[--fit:clamp(3rem,13vw,5rem)] xl:[--fit:5.75rem]' : '[--fit:clamp(4rem,17.5vw,6.5rem)] xl:[--fit:7.75rem]')}><Lettering text={recipe.title} /></h1>
              </div>
              {options}
            </div>
            {recipe.riddle && <p className="mt-6 max-w-xl text-xl leading-snug font-medium whitespace-pre-line italic">{recipe.riddle}</p>}
            <MetaLine recipe={recipe} extra={library ? (wikibooks ? undefined : 'From the Sagebook kitchen') : cookbookTitle} className="mt-5 text-lg" />
            {origin && <p className="mt-2">Adapted from <a href={origin.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline wrap-anywhere">{origin.site}</a></p>}
            {recipe.forkedFrom && <ForkCredit from={recipe.forkedFrom} className="mt-2" />}
            {post && <Byline post={post} className="mt-3 max-w-full" />}
            {post && isAuthor && <p className="mt-1"><Link href={href} className="inline-flex min-h-11 items-center font-semibold underline">This is yours. Open it in your recipes</Link></p>}
            {recipe.published && WORLD_OPEN && (
              <p className="mt-1">
                <Link href={`/world/${encodeURIComponent(recipe.id)}`} className="inline-flex min-h-11 items-center gap-1.5 font-bold hover:underline"><WorldIcon aria-hidden className="size-5" />Shared with the world</Link>
              </p>
            )}
            {action && (
              <div className="mt-7 flex flex-wrap gap-4">
                {action}
                {library && <SaveButton title={recipe.title} cookbooks={cookbooks} isCopy={isCopy} save={saveLibrary} className="h-14 w-full px-6 text-lg sm:w-auto" />}
                {post && !isAuthor && <SaveCopyButton post={post} cookbooks={cookbooks} className="h-14 w-full px-6 text-lg sm:w-auto" />}
              </div>
            )}
            {post && <PostBar post={post} full className="mt-5 -ml-2.5" />}
            {(library || options) && !recipe.deleted && <AskAbout recipe={recipe} copies={Boolean(library) && !own.recipes.some((r) => !r.deleted && isCopy(r))} disabled={asking || (Boolean(library) && own.status === 'loading')} onAsk={onAsk} />}
          </div>
          {poster
            ? <Sticker name={stickerFor(recipe)} className="drift pointer-events-none -my-4 w-44 justify-self-end rotate-6 max-lg:absolute max-lg:right-0 max-lg:-bottom-10 max-lg:z-20 max-lg:w-28 max-sm:w-24 lg:w-full lg:max-w-80" />
            : <img src={post ? thumbUrl(recipe.photoUrl!, 1200) : bigPhoto(recipe.photoUrl!)} alt="" className="poster-card aspect-[4/3] w-full rotate-1 object-cover max-lg:order-first" />}
        </div>
        {cloth !== 'ivory' && <Drips className={{ sun: 'text-sun', ink: 'text-ink', bone: 'text-bone' }[cloth]} />}
      </header>

      {post?.hidden && (
        <div role="status" className="note mb-10 p-5 text-lg" data-tone="alert">
          <p>A moderator hid this recipe, so only you can see this page. If you think that's a mistake, write to <Contact />.</p>
        </div>
      )}

      {recipe.deleted && (
        <div role="status" className="note mb-10 p-5 text-lg" data-tone="alert">
          <p>This recipe is deleted.</p>
          <Button className="mt-4 h-12" onClick={onRestore}>Restore recipe</Button>
        </div>
      )}

      <ThreadBoard selected={selected} steps={selectedSteps}>
        <div className="gap-14 xl:grid xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <section aria-labelledby="ingredients-heading" className="mb-12">
            <Scaler recipe={recipe} view={view} />
            <h2 id="ingredients-heading" className="display mt-14 mb-2 text-6xl">Ingredients</h2>
            <p className="mb-4 text-muted-foreground">Tap a dot to see which steps use it.</p>
            {view.scaled.groups.length === 0 && <p className="text-muted-foreground">No ingredients yet.</p>}
            {view.scaled.groups.map((g) => (
              <div key={g.id} className="mb-5">
                {view.scaled.groups.length > 1 && <h3 className="display mt-6 mb-1 inline-block bg-ink px-2 pt-1 pb-0.5 text-xl text-sun">{g.name}</h3>}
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
            <h2 id="method-heading" className="display mb-8 text-6xl">Method</h2>
            <div className="space-y-9">
              <RecipeBlocks recipe={recipe} rows={[...view.scaled.byId.values()]} highlight={selected ? { steps: selectedSteps, name: names.get(selected) ?? '' } : undefined} />
            </div>
          </section>
        </div>
      </ThreadBoard>
      {wikibooks && <WikibooksCredit url={recipe.source.url!} photo={library?.photo} />}
      {post && !post.hidden && <Replies post={post} />}
    </article>
  );
}

/** The Sage, one tap from the recipe: what this one could need, or anything else. `copies`: the first question saves the cook's own copy. */
function AskAbout({ recipe, copies, disabled, onAsk }: { recipe: Recipe; copies: boolean; disabled: boolean; onAsk: (question?: string) => void }) {
  const lines = allIngredients(recipe).map(lineOf);
  const questions = changesFor({ title: recipe.title, ingredients: lines, servings: recipe.baseServings, steps: recipe.blocks.filter((b) => b.type === 'step').length, swap: lines.map((l) => swapsIn(l)?.name).find(Boolean) })
    .filter((q) => !/^(?:Make it for|Find similar)/.test(q)); // the servings are right below
  return (
    <section aria-label="Ask the Sage" className="mt-6">
      <ul className="flex flex-wrap gap-x-3 gap-y-2">
        <li><button type="button" disabled={disabled} onClick={() => onAsk()} className="tag inline-flex min-h-11 items-center gap-2 px-4 font-bold text-ink [--tag-edge:var(--ink)] [--tag:var(--sun)] disabled:opacity-45"><LogoMark className="size-6" />Ask the Sage</button></li>
        {questions.map((q) => <li key={q}><button type="button" disabled={disabled} onClick={() => onAsk(q)} className="tag inline-flex min-h-11 items-center px-4 text-left font-bold text-card-foreground disabled:opacity-45">{q}</button></li>)}
      </ul>
      {copies && <p className="mt-2 text-sm text-muted-foreground">The Sage works on your own copy. This recipe stays as it is.</p>}
    </section>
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
          {paths.map((d, i) => (
            <Fragment key={`${selected}-${i}`}>
              <path d={d} pathLength={1} className="thread-path" style={{ '--len': 1 } as CSSProperties} />
              <path d={d} pathLength={1} className="thread-path thread-core" style={{ '--len': 1 } as CSSProperties} />
            </Fragment>
          ))}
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
    <div className="on-ink sage-panel p-5 pb-6">
      <p className="display mb-4 flex items-center gap-2.5 text-2xl text-sun"><LogoMark className="size-8" />Servings, scaled by the Sage</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="default" size="icon" className="size-12" aria-label="Fewer servings" disabled={view.servings <= MIN_SERVINGS} onClick={() => view.setServings(view.servings - 1)}><Minus aria-hidden /></Button>
        <label htmlFor="servings" className="sr-only">Servings</label>
        <Input
          id="servings"
          inputMode="numeric"
          className="h-12 w-20 text-center text-2xl font-extrabold"
          value={typed ?? String(view.servings)}
          onChange={(e) => setTyped(e.target.value)}
          onBlur={commitTyped}
          onKeyDown={(e) => e.key === 'Enter' && commitTyped()}
        />
        <Button variant="default" size="icon" className="size-12" aria-label="More servings" disabled={view.servings >= MAX_SERVINGS} onClick={() => view.setServings(view.servings + 1)}><Plus aria-hidden /></Button>
        <span className="ml-1 font-bold" aria-live="polite">
          servings · {factorText(view.scaled.factor)}
        </span>
      </div>
      {view.servings <= MIN_SERVINGS && <p className="mt-2 text-sm text-muted-foreground">Can't go below 1 serving.</p>}
      {note && <p role="alert" className="mt-1 text-sm text-destructive">{note}</p>}
      {example && (
        <p className="mt-4 leading-relaxed font-bold text-sun">
          {example.ingredient.name.split(',')[0]}: {example.base} → {example.amount} ({MODE_INFO[example.ingredient.scaleMode].label.toLowerCase()}).
          <span className="block font-normal text-muted-foreground">Salt, spices and leavening scale gently so bigger batches aren't over-seasoned.</span>
        </p>
      )}

      {tags.length > 0 && (
        <details className="mt-4 border-t-2 border-line pt-1">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold"><ChevronDown aria-hidden className="size-5 stroke-[3]" /> Adjust taste</summary>
          <div className="mt-2 space-y-4">
            {tags.map((tag) => {
              const value = view.taste[tag] ?? 1;
              const index = Math.max(0, TASTE_STEPS.findIndex((s) => s.value === value));
              return (
                <div key={tag}>
                  <div className="mb-3 flex justify-between"><span id={`taste-${tag}`}>{TASTE_LABELS[tag]}</span><span className="font-semibold">{TASTE_STEPS[index]!.label}</span></div>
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
    <li className="border-b-2 border-line py-1.5 last:border-b-0">
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={onSelect}
          aria-pressed={selected}
          aria-label={`Steps that use ${i.name}`}
          className="-ml-3 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-secondary"
        >
          <span data-pin={i.id} data-state={used ? undefined : 'unused'} className={cn('pin-head transition-transform duration-200 ease-[cubic-bezier(0.2,1.6,0.4,1)]', selected && 'scale-150')} />
        </button>
        <span className="min-w-0 flex-1 py-2.5 text-[1.0625rem] leading-snug break-words">
          <span key={row.amount} className={cn('font-extrabold', row.changed && 'changed')}>{row.amount}</span>
          {row.changed && i.qty !== null && <s className="ml-1.5 text-sm text-muted-foreground"><span className="sr-only">was </span>{row.base}</s>}{' '}
          {i.name}
          {nonLinear && <span className="ml-1.5 rounded-md border-2 border-border px-1.5 py-px text-xs font-bold">{MODE_INFO[i.scaleMode].label}</span>}
          {row.roundedFrom && <span className="block text-sm text-muted-foreground">rounded from {row.roundedFrom}</span>}
        </span>
        {i.qty !== null && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="size-11 shrink-0 text-muted-foreground" aria-label={`Why ${row.amount} ${i.name}?`}><Info aria-hidden /></Button>
            </PopoverTrigger>
            <PopoverContent className="on-ink border-sun p-4 text-base">
              <p className="display text-2xl text-sun">{MODE_INFO[i.scaleMode].label}</p>
              <p>{MODE_INFO[i.scaleMode].meaning}.</p>
              <p className="font-bold">{row.base} {factorText(factor)} → {row.amount}</p>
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
                <a key={s.id} href={`#step-${s.id}`} className="inline-flex min-h-11 items-center rounded-md border-2 border-border bg-sun px-2.5 font-bold text-ink">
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

/** Steps, videos, notes and taste tips in recipe order; `rows` = the scaled ingredients, for the amounts steps name. `highlight` marks the steps one ingredient is used in. */
export function RecipeBlocks({ recipe, rows = [], highlight }: { recipe: Recipe; rows?: ScaledRow[]; highlight?: { steps: Set<string>; name: string } }) {
  let stepNo = 0;
  return (
    <>
      {recipe.blocks.map((b) => {
        switch (b.type) {
          case 'step': {
            stepNo += 1;
            const lit = highlight?.steps.has(b.id);
            return (
              <div key={b.id} id={`step-${b.id}`} className="grid scroll-mt-24 grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3">
                <h3 className="row-span-3 flex flex-col items-start gap-2">
                  <span className={cn('display min-w-11 border-[2.5px] px-2 pt-1 pb-0.5 text-center text-4xl transition-colors', stepNo % 2 ? '-rotate-3' : 'rotate-2', lit ? 'border-border bg-sun text-ink' : 'border-border bg-ink text-ivory')}><span className="sr-only">Step </span>{stepNo}</span>
                  <span data-step-pin={b.id} aria-hidden className={cn('pin-head ml-4', !lit && 'opacity-0')} />
                </h3>
                {lit && <span className="changed mb-1.5 w-fit text-sm font-bold">{highlight!.name.split(',')[0]}</span>}
                <p className="max-w-[62ch] text-lg leading-relaxed whitespace-pre-wrap"><StepText text={scaleStep(b.text, rows)} /></p>
                {b.timerSeconds && <p className="on-ink mt-3 inline-flex w-fit items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-bold text-sun!"><TimerIcon aria-hidden className="size-4 stroke-[2.8]" /> {clockText(b.timerSeconds)} timer</p>}
              </div>
            );
          }
          case 'video_clip':
            return <VideoClip key={b.id} clip={b} />;
          case 'note':
            return <p key={b.id} className="note p-5 whitespace-pre-wrap">{b.text}</p>;
          case 'taste_tip':
            return (
              <aside key={b.id} className="note -rotate-[0.6deg] p-5 text-lg" data-tone="tip">
                <span className="display mr-1 text-2xl">Taste tip: </span>{b.text}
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
  if (!online && !playing) return <p className="note p-4">Video needs a connection.</p>;
  if (playing) {
    const params = new URLSearchParams({ autoplay: '1', ...(clip.startTime !== undefined && { start: String(clip.startTime) }), ...(clip.endTime !== undefined && { end: String(clip.endTime) }) });
    return (
      <iframe
        className="aspect-video w-full rounded-lg border-[3px] border-border"
        src={`https://www.youtube-nocookie.com/embed/${clip.youtubeId}?${params}`}
        title="Recipe video"
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    );
  }
  return (
    <button type="button" onClick={() => setPlaying(true)} className="group/play relative block w-full overflow-hidden rounded-lg border-[3px] border-border" aria-label={`Play video${clip.startTime ? ` from ${clockText(clip.startTime)}` : ''}`}>
      <img src={`https://i.ytimg.com/vi/${clip.youtubeId}/hqdefault.jpg`} alt="" className="aspect-video w-full object-cover" loading="lazy" />
      <span className="absolute inset-0 flex items-center justify-center"><span className="slab rounded-lg bg-sun p-5 text-ink"><Play aria-hidden className="size-8 fill-current" /></span></span>
    </button>
  );
}
