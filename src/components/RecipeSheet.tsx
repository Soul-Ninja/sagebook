import { estimateMinutes } from '@/lib/duration';
import type { TidiedRecipe } from '@/lib/tidy';
import { cn } from '@/lib/utils';

/**
 * The recipe being written, as it reads now. While the Sage writes, `live` lines replace the old ones from the top
 * and the lines not reached yet stay, faded, so nothing jumps away. `marked` = lines the last change brought in.
 */
export function RecipeSheet({ recipe, live, marked = [] }: { recipe: TidiedRecipe; live: TidiedRecipe | null; marked?: string[] }) {
  const merge = (now: string[], old: string[], done: boolean) => [
    ...now.map((text) => ({ text, old: false })),
    ...(done ? [] : old.slice(now.length).map((text) => ({ text, old: true }))),
  ];
  const ingredients = merge(live?.ingredients ?? (live ? [] : recipe.ingredients), recipe.ingredients, !live || live.steps.length > 0);
  const steps = merge(live ? live.steps : recipe.steps, recipe.steps, !live);
  const r = { ...recipe, ...(live && { title: live.title || recipe.title, riddle: live.riddle ?? recipe.riddle, servings: live.servings ?? recipe.servings, prepMinutes: live.prepMinutes ?? recipe.prepMinutes, cookMinutes: live.cookMinutes ?? recipe.cookMinutes }) };
  const estimate = r.prepMinutes || r.cookMinutes ? 0 : estimateMinutes(steps.map((s) => s.text));
  const meta = [r.servings && `Serves ${r.servings}`, r.prepMinutes && `Prep ${r.prepMinutes} min`, r.cookMinutes && `Cook ${r.cookMinutes} min`, estimate > 0 && `About ${estimate} min`].filter(Boolean);
  const isNew = (text: string) => !live && marked.includes(text);

  return (
    <article aria-busy={Boolean(live)} className="p-5 sm:p-7">
      <h2 className="display text-5xl wrap-anywhere sm:text-6xl">{r.title || 'Untitled recipe'}</h2>
      {r.riddle && <p className="mt-2 max-w-[50ch] text-base whitespace-pre-line text-muted-foreground italic">{r.riddle}</p>}
      {meta.length > 0 && <p className="tabular mt-3 text-base font-semibold">{meta.join(' · ')}</p>}

      <h3 className="display mt-8 text-3xl">Ingredients</h3>
      <ul className="mt-2 divide-y-2 divide-line">
        {ingredients.map((x, i) => <li key={i} className={cn('py-2 text-base', x.old && 'opacity-50')}><span className={isNew(x.text) ? 'changed' : undefined}>{x.text}</span></li>)}
      </ul>
      {!ingredients.length && <p className="mt-2 text-base text-muted-foreground">None yet.</p>}

      <h3 className="display mt-8 text-3xl">Method</h3>
      <ol className="mt-3 space-y-3">
        {steps.map((x, i) => (
          <li key={i} className={cn('grid grid-cols-[2rem_minmax(0,1fr)] text-base', x.old && 'opacity-50')}>
            <span aria-hidden className="display text-2xl leading-none">{i + 1}</span>
            <span className="max-w-[60ch]"><span className={isNew(x.text) ? 'changed' : undefined}>{x.text}</span></span>
          </li>
        ))}
      </ol>
      {!steps.length && <p className="mt-2 text-base text-muted-foreground">None yet.</p>}
    </article>
  );
}
