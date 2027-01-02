import { ArrowLeft, Check, X, ChevronLeft, ChevronRight, Minus, MoreVertical, Plus, SunMedium } from 'lucide-react';
import { useEffect, useLayoutEffect, useState } from 'react';
import { toast } from 'sonner';
import { StepText } from '@/components/StepText';
import { Link } from '@/components/Link';
import { PageTitle } from '@/components/PageTitle';
import { Sticker } from '@/components/Sticker';
import { TimerRow, TimersTray } from '@/components/shell/Timers';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useUser } from '@/hooks/useAuth';
import { useRecipes } from '@/hooks/useCookbook';
import { useCookingSession } from '@/hooks/useCookingSession';
import { useLocal } from '@/hooks/useLocal';
import { useScalerView } from '@/hooks/useScalerView';
import { useAlertPermission, useTimers } from '@/hooks/useTimers';
import { usePrefs } from '@/hooks/usePrefs';
import { useWakeLock } from '@/hooks/useWakeLock';
import { useCookable, usePost } from '@/hooks/useWorld';
import { scaleStep } from '@/lib/steps';
import { clockText } from '@/lib/editor';
import { cn } from '@/lib/utils';
import { WORLD_OPEN } from '@/lib/world';
import { unlockAudio } from '@/services/alerts';
import { KEYS, localKeys } from '@/services/device';
import { startTimer } from '@/services/timers';
import type { Recipe, StepBlock } from '@/types/recipe';

/** /cook: sessions to resume and running timers (UI-PLAN §5). */
export function CookTab() {
  const user = useUser();
  const { recipes, status } = useRecipes(user.uid);
  const { timers } = useTimers();
  const ids = new Set([...localKeys(KEYS.cookPrefix).map((k) => k.slice(KEYS.cookPrefix.length)), ...timers.map((t) => t.recipeId)]);
  const sessions = recipes.filter((r) => ids.has(r.id));
  // Started from the World: not in this cook's recipes, so each is looked up as a shared one.
  const others = WORLD_OPEN && status === 'ready' ? [...ids].filter((id) => !recipes.some((r) => r.id === id)) : [];
  const [found, setFound] = useState<string[]>([]);
  const inProgress = sessions.length + others.filter((id) => found.includes(id)).length;

  return (
    <>
      <PageTitle tone="ink" sticker="pot">Cook</PageTitle>
      {inProgress > 0 && <h2 id="sessions" className="display mb-4 text-5xl">In progress</h2>}
      <ul aria-labelledby={inProgress > 0 ? 'sessions' : undefined} className={cn('space-y-2', inProgress > 0 && 'mb-6')}>
        {sessions.map((r) => <SessionRow key={r.id} id={r.id} title={r.title} />)}
        {others.map((id) => <SharedSessionRow key={id} id={id} onFound={() => setFound((f) => (f.includes(id) ? f : [...f, id]))} />)}
      </ul>
      {!inProgress && !timers.length ? (
        <section className="sheet flex flex-col items-start gap-6 p-6 sm:flex-row sm:items-center sm:gap-10 sm:p-10">
          <Sticker name="pan" className="w-32 -rotate-6 sm:w-44" />
          <div>
          <h2 className="display text-5xl sm:text-6xl">Nothing cooking yet</h2>
          <Button asChild className="mt-5 h-12 px-6"><Link href="/recipes">Pick a recipe</Link></Button>
          </div>
        </section>
      ) : (
        <TimersTray />
      )}
    </>
  );
}

function SessionRow({ id, title }: { id: string; title: string }) {
  return (
    <li className="sheet flex items-center justify-between gap-3 p-4">
      <span className="display truncate text-3xl">{title}</span>
      <Button asChild className="h-11"><Link href={`/cook/${encodeURIComponent(id)}`}>Resume<span className="sr-only"> {title}</span></Link></Button>
    </li>
  );
}

/** Nothing until (and unless) the shared recipe is found: its cook may have stopped sharing it. */
function SharedSessionRow({ id, onFound }: { id: string; onFound: () => void }) {
  const { post } = usePost(id);
  const exists = post !== null;
  useEffect(() => {
    if (exists) onFound();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- report once per recipe
  }, [exists]);
  return post && <SessionRow id={id} title={post.title} />;
}

/** /cook/:id: full-screen session (nav hidden by the shell). */
export function CookingSession({ recipeId }: { recipeId: string }) {
  const { recipe, status, shared } = useCookable(recipeId);
  if (status === 'loading') return <Skeleton className="h-64" aria-label="Loading the recipe" />;
  if (!recipe) {
    return (
      <>
        <h1 tabIndex={-1} className="display text-5xl">Recipe not found</h1>
        <Link href="/cook" className="mt-4 inline-flex min-h-11 items-center font-bold underline">Back to Cook</Link>
      </>
    );
  }
  return <Session recipe={recipe} shared={shared} />;
}

function Session({ recipe, shared }: { recipe: Recipe; shared: boolean }) {
  const view = useScalerView(recipe);
  const s = useCookingSession(recipe);
  const wake = useWakeLock(usePrefs()[0].keepAwake);
  const [hideWakeBanner, setHideWakeBanner] = useLocal(KEYS.wakeNoticeDismissed, false);
  const big = s.progress.larger;

  // The Sage's display: the whole page (and menus/toasts it opens) switches to the dark readout, before first paint.
  useLayoutEffect(() => {
    document.body.classList.add('sage-hud', 'on-ink');
    return () => document.body.classList.remove('sage-hud', 'on-ink');
  }, []);

  const onReset = () => {
    const undo = s.reset();
    // Top: the bottom dock grows with each running timer, so no bottom offset clears it.
    toast('Progress reset', { position: 'top-center', action: { label: 'Undo', onClick: undo } });
  };

  return (
    <div className={cn(big ? 'text-xl' : 'text-lg')}>
      <header className="mb-4 flex items-center gap-2">
        <Button asChild variant="ghost" size="icon" className="size-12 shrink-0">
          <Link href={`/${shared ? 'world' : 'r'}/${encodeURIComponent(recipe.id)}`} aria-label="Exit cooking mode"><ArrowLeft aria-hidden /></Link>
        </Button>
        <h1 tabIndex={-1} className="min-w-0 flex-1 display truncate pt-1 text-4xl text-sun outline-none" title={recipe.title}>{recipe.title}</h1>
        {wake === 'on' && <span className="hidden items-center gap-1.5 text-sm font-bold text-sun sm:inline-flex"><SunMedium aria-hidden className="size-4" />Screen stays on</span>}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-12" aria-label="Cooking options"><MoreVertical aria-hidden /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onReset}>Reset progress</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {recipe.deleted && <p role="status" className="note mb-4 p-4 text-base">This recipe is deleted. Timers still finish.</p>}

      {(wake === 'unsupported' || wake === 'denied') && !hideWakeBanner && (
        <div role="status" className="note mb-4 flex items-center gap-2 py-1 pr-1 pl-4 text-base">
          <p className="min-w-0 flex-1">Screen may turn off. On iPhone, add Sagebook to your Home Screen.</p>
          <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Dismiss screen notice" onClick={() => setHideWakeBanner(true)}><X aria-hidden /></Button>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-base">
        <span className="inline-flex items-center gap-2">
          <Button variant="outline" size="icon" className="size-12" aria-label="Fewer servings" disabled={view.servings <= 1} onClick={() => view.setServings(view.servings - 1)}><Minus aria-hidden /></Button>
          <span className="min-w-24 text-center" aria-live="polite"><span className="font-mono text-xl font-bold text-sun">{view.servings}</span> servings</span>
          <Button variant="outline" size="icon" className="size-12" aria-label="More servings" onClick={() => view.setServings(view.servings + 1)}><Plus aria-hidden /></Button>
        </span>
        <label className="inline-flex min-h-11 items-center gap-3 font-bold">
          <Switch checked={big} onCheckedChange={s.setLarger} /> Larger text
        </label>
      </div>

      <Tabs value={s.tab} onValueChange={(v) => s.setTab(v as 'ingredients' | 'steps')}>
        {s.hasIngredients && (
          <TabsList className="mb-4 w-full group-data-horizontal/tabs:h-auto">
            <TabsTrigger value="ingredients" className="h-13 text-lg font-extrabold data-active:border-sun data-active:bg-sun data-active:text-ink">Ingredients</TabsTrigger>
            <TabsTrigger value="steps" className="h-13 text-lg font-extrabold data-active:border-sun data-active:bg-sun data-active:text-ink">Steps</TabsTrigger>
          </TabsList>
        )}

        {/* TabsContent defaults to text-sm; Cooking Mode needs its large text. */}
        <TabsContent value="ingredients" className={big ? 'text-xl' : 'text-lg'}>
          <ul className="space-y-3">
            {view.scaled.groups.flatMap((g) =>
              g.rows.map((row) => {
                const checked = s.progress.checked.includes(row.ingredient.id);
                return (
                  <li key={row.ingredient.id}>
                    {/* The whole row is the target; checked = icon + strikethrough, not color alone. */}
                    <button
                      type="button"
                      aria-pressed={checked}
                      onClick={() => s.toggleChecked(row.ingredient.id)}
                      className={cn('flex min-h-16 w-full items-center gap-4 rounded-lg border-[2.5px] p-3.5 text-left transition-[translate,background-color] active:translate-x-1', checked ? 'border-line bg-muted text-muted-foreground line-through decoration-2' : 'border-border bg-card')}
                    >
                      <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-md border-[2.5px] border-sun', checked && 'bg-sun text-ink')}>{checked && <Check aria-hidden className="size-6 stroke-[3.5]" />}</span>
                      <span><span className="font-mono font-bold text-sun">{row.amount}</span> {row.ingredient.name}</span>
                    </button>
                  </li>
                );
              }),
            )}
          </ul>
        </TabsContent>

        <TabsContent value="steps" className={big ? 'text-xl' : 'text-lg'}>
          {s.steps.length === 0 ? (
            <div className="sheet p-6">
              <p>This recipe has no steps yet.</p>
              {!shared && <Button asChild className="mt-3 h-11"><Link href={`/r/${encodeURIComponent(recipe.id)}/edit`}>Edit recipe</Link></Button>}
            </div>
          ) : (
            <Steps recipe={recipe} session={s} byId={view.scaled.byId} />
          )}
        </TabsContent>
      </Tabs>

      <div className="sticky bottom-0 z-30 -mx-4 mt-6 space-y-2.5 border-t-[3px] border-sun bg-background px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-base">
        <TimerDock />
        {s.tab === 'steps' && s.steps.length > 0 && (
          <nav aria-label="Steps" className="grid grid-cols-2 gap-3">
            <Button variant="outline" className="h-16 text-lg" disabled={s.step === 0} onClick={() => s.goTo(s.step - 1)}><ChevronLeft aria-hidden /> Previous step</Button>
            <Button className="h-16 text-lg" disabled={s.step >= s.steps.length - 1} onClick={() => s.goTo(s.step + 1)}>Next step <ChevronRight aria-hidden /></Button>
          </nav>
        )}
      </div>
    </div>
  );
}

/** Every timer (this recipe and others), most urgent first, with its controls: visible on every step and tab. */
function TimerDock() {
  const { timers, now } = useTimers();
  if (!timers.length) return null;
  return (
    <section aria-label="Timers" className="max-h-[40vh] space-y-2 overflow-y-auto">
      {timers.map((t) => <TimerRow key={t.id} timer={t} now={now} controls />)}
    </section>
  );
}

function Steps({ recipe, session: s, byId }: { recipe: Recipe; session: ReturnType<typeof useCookingSession>; byId: ReturnType<typeof useScalerView>['scaled']['byId'] }) {
  const [overview, setOverview] = useState(false);
  const step = s.steps[s.step]!;
  const done = s.progress.done.includes(step.id);
  const rows = [...byId.values()];

  if (overview) {
    return (
      <>
        <ol className="space-y-2">
          {s.steps.map((st, i) => (
            <li key={st.id}>
              <button type="button" onClick={() => { s.goTo(i); setOverview(false); }} className={cn('w-full rounded-lg border-[2.5px] bg-card p-4 text-left', i === s.step ? 'border-sun' : 'border-border')}>
                <span className="display text-2xl text-sun">Step {i + 1}{s.progress.done.includes(st.id) ? ' · done' : ''}</span>
                <span className="line-clamp-2 block text-base"><StepText text={scaleStep(st.text, rows)} /></span>
              </button>
            </li>
          ))}
        </ol>
        <Button variant="outline" className="mt-4 h-12" onClick={() => setOverview(false)}>Back to step {s.step + 1}</Button>
      </>
    );
  }

  return (
    <div>
      {/* The Sage's step track: done steps filled, the current one pinned. The heading carries the same count in words. */}
      <ol aria-hidden className="mb-6 flex gap-1.5">
        {s.steps.map((st, i) => (
          <li
            key={st.id}
            className={cn(
              'h-3 flex-1 -skew-x-12 rounded-[2px] border-2 transition-colors duration-200',
              i === s.step ? 'border-sun bg-sun' : s.progress.done.includes(st.id) ? 'border-ivory bg-ivory' : 'border-border',
            )}
          />
        ))}
      </ol>
      <div className="flex items-center justify-between gap-2">
        <h2 key={s.step} className="display text-[3.5em] text-sun" aria-live="polite">Step {s.step + 1} <span className="text-[0.4em] text-muted-foreground">/ {s.steps.length}{done ? ' · done' : ''}</span></h2>
        <Button variant="ghost" className="-mr-2 h-11 underline underline-offset-4" onClick={() => setOverview(true)}>All steps</Button>
      </div>
      <p className="mt-4 text-[1.5em] leading-snug font-semibold whitespace-pre-wrap"><StepText text={scaleStep(step.text, rows)} /></p>

      {!!step.ingredientIds?.length && (
        <ul className="note mt-6 space-y-2.5 p-4 text-lg">
          {step.ingredientIds.map((id) => {
            const row = byId.get(id);
            return row ? <li key={id} className="flex items-center gap-2"><span aria-hidden className="size-2.5 shrink-0 rounded-full bg-sun" /><span className="font-mono font-bold text-sun">{row.amount}</span> {row.ingredient.name}</li> : null;
          })}
        </ul>
      )}

      <StepTimer recipe={recipe} step={step} index={s.step} />

      <Button
        variant="outline"
        className={cn('mt-7 h-14 w-full text-lg', done && 'bg-ivory text-ink')}
        aria-pressed={done}
        onClick={() => s.toggleDone(step.id)}
      >
        <Check aria-hidden className="size-5!" />{done ? 'Done' : 'Mark step done'}
      </Button>
    </div>
  );
}

function StepTimer({ recipe, step, index }: { recipe: Recipe; step: StepBlock; index: number }) {
  const { timers } = useTimers();
  const alerts = useAlertPermission();
  const [promptVisible, setPromptVisible] = useLocal(KEYS.alertsPromptPending, false);
  // Step first: labels truncate, and the step number is what tells two timers apart.
  const label = `Step ${index + 1} · ${recipe.title}`;
  const running = timers.some((t) => t.recipeId === recipe.id && t.label === label);
  if (!step.timerSeconds) return null;

  const onStart = () => {
    unlockAudio(); // this tap is the gesture that allows the finish beep later
    startTimer(recipe.id, label, step.timerSeconds!);
    if (alerts.shouldAsk) setPromptVisible(true);
  };

  return (
    <div className="mt-6 space-y-3">
      {running
        ? <p className="text-base text-muted-foreground">This step's timer is in the bar below.</p>
        : <Button className="h-14 px-6 text-lg" onClick={onStart}>Start <span className="font-mono">{clockText(step.timerSeconds)}</span> timer</Button>}

      {promptVisible && alerts.shouldAsk && (
        <div className="note p-4 text-base">
          {/* Benefit first, in context of the first timer; honest about the page having to stay alive. */}
          <p>Get an alert when this timer ends, even if you switch apps. Alerts work while Sagebook is still open in the background.</p>
          <div className="mt-2 flex gap-2">
            <Button className="h-11" onClick={async () => { await alerts.request(); setPromptVisible(false); }}>Turn on alerts</Button>
            <Button variant="ghost" className="h-11" onClick={() => { alerts.notNow(); setPromptVisible(false); }}>Not now</Button>
          </div>
        </div>
      )}
    </div>
  );
}
