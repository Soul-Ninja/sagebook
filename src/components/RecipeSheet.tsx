import type { ReactNode } from 'react';
import { StepText } from '@/components/StepText';
import { lineDiff } from '@/lib/chat';
import { estimateMinutes } from '@/lib/duration';
import type { TidiedRecipe } from '@/lib/tidy';
import { cn } from '@/lib/utils';

interface Line {
  text: string;
  kind: 'same' | 'out' | 'in';
  /** Not reached yet by the answer being written. */
  old?: boolean;
}

/**
 * The recipe being written, as it reads now. While the Sage writes, `live` lines replace the old ones from the top
 * and the lines not reached yet stay, faded, so nothing jumps away. `was` = the version before a proposed change: lines
 * that go are struck through, new ones highlighted.
 */
export function RecipeSheet({ recipe, live, was }: { recipe: TidiedRecipe; live: TidiedRecipe | null; was?: TidiedRecipe }) {
  const before = live ? undefined : was;
  const lines = (now: string[] = [], then: string[] | undefined, done: boolean, writing?: string[]): Line[] =>
    live
      ? [...(writing ?? []).map((text): Line => ({ text, kind: 'same' })), ...(done ? [] : now.slice(writing?.length ?? 0).map((text): Line => ({ text, kind: 'same', old: true })))]
      : before ? lineDiff(then ?? [], now) : now.map((text) => ({ text, kind: 'same' }));
  const ingredients = lines(recipe.ingredients, before?.ingredients, Boolean(live?.steps.length), live?.ingredients);
  const steps = lines(recipe.steps, before?.steps, false, live?.steps);
  const equipment = lines(recipe.equipment ? [recipe.equipment] : [], before?.equipment ? [before.equipment] : [], false, live?.equipment ? [live.equipment] : []);
  const tips = lines(recipe.tips, before?.tips, false, live?.tips);
  const swaps = lines(recipe.swaps, before?.swaps, false, live?.swaps);
  const r = { ...recipe, ...(live && { title: live.title || recipe.title, riddle: live.riddle ?? recipe.riddle, servings: live.servings ?? recipe.servings, prepMinutes: live.prepMinutes ?? recipe.prepMinutes, cookMinutes: live.cookMinutes ?? recipe.cookMinutes }) };
  const [meta, metaWas] = [metaOf(r, steps.filter((s) => s.kind !== 'out').map((s) => s.text)), before && metaOf(before, before.steps)];

  let n = 0;
  return (
    <article aria-busy={Boolean(live)} className="p-5 sm:p-7">
      <h2 className="display text-5xl wrap-anywhere sm:text-6xl">{r.title || 'Untitled recipe'}</h2>
      {before && before.title !== r.title && before.title && <p className="mt-1 text-base"><Text line={{ text: before.title, kind: 'out' }} /></p>}
      {r.riddle && <p className="mt-2 max-w-[50ch] text-base whitespace-pre-line text-muted-foreground italic">{r.riddle}</p>}
      {meta && <p className="tabular mt-3 text-base font-semibold"><Text line={{ text: meta, kind: before && metaWas !== meta ? 'in' : 'same' }} /></p>}
      {metaWas && metaWas !== meta && <p className="tabular mt-1 text-base"><Text line={{ text: metaWas, kind: 'out' }} /></p>}

      <h3 className="display mt-8 text-3xl">Ingredients</h3>
      <List lines={ingredients} />
      {!ingredients.length && <p className="mt-2 text-base text-muted-foreground">None yet.</p>}
      {equipment.length > 0 && <><h3 className="display mt-8 text-3xl">Equipment</h3><List lines={equipment} /></>}

      <h3 className="display mt-8 text-3xl">Method</h3>
      <ol className="mt-3 space-y-3">
        {steps.map((x, i) => (
          <li key={i} className={cn('grid grid-cols-[2rem_minmax(0,1fr)] text-base', x.old && 'opacity-50')}>
            <span aria-hidden className="display text-2xl leading-none">{x.kind === 'out' ? '' : ++n}</span>
            <span className="max-w-[60ch]"><Text line={x}><StepText text={x.text} /></Text></span>
          </li>
        ))}
      </ol>
      {!steps.length && <p className="mt-2 text-base text-muted-foreground">None yet.</p>}

      {tips.length > 0 && <><h3 className="display mt-8 text-3xl">Tips</h3><List lines={tips} /></>}
      {swaps.length > 0 && <><h3 className="display mt-8 text-3xl">Swaps</h3><List lines={swaps} /></>}
    </article>
  );
}

function metaOf(r: TidiedRecipe, steps: string[]): string {
  const estimate = r.prepMinutes || r.cookMinutes ? 0 : estimateMinutes(steps);
  return [r.servings && `Serves ${r.servings}`, r.prepMinutes && `Prep ${r.prepMinutes} min`, r.cookMinutes && `Cook ${r.cookMinutes} min`, estimate > 0 && `About ${estimate} min`].filter(Boolean).join(' · ');
}

const List = ({ lines }: { lines: Line[] }) => (
  <ul className="mt-2 divide-y-2 divide-line">
    {lines.map((x, i) => <li key={i} className={cn('py-2 text-base', x.old && 'opacity-50')}><Text line={x} /></li>)}
  </ul>
);

function Text({ line: { text, kind }, children = text }: { line: Line; children?: ReactNode }) {
  if (kind === 'out') return <del className="text-muted-foreground"><span className="sr-only">Goes: </span>{children}</del>;
  if (kind === 'in') return <ins className="changed no-underline"><span className="sr-only">New: </span>{children}</ins>;
  return children;
}
