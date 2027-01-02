import { Minus, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { starterById } from '@/data/starters';
import { formatAmount } from '@/engine/format';
import { useSeen } from '@/hooks/useSeen';
import { MODE_INFO, scaleRecipe } from '@/lib/scaling';
import { cn } from '@/lib/utils';
import { wantsCalm } from '@/services/prefs';

const DISHES = [
  { label: 'Chana masala', recipe: starterById('starter-chana-masala')! },
  { label: 'Pancakes', recipe: starterById('starter-buttermilk-pancakes')! },
];
const SHOWN = 8;
const MAX = 40;

/** The app's own scaler on two of its own recipes. Counts up once by itself; any touch takes over. */
export function ScaleDemo() {
  const [dish, setDish] = useState(DISHES[0]!);
  const [servings, setServings] = useState(4);
  const box = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const seen = useSeen(box);

  useEffect(() => {
    if (!seen || touched.current) return;
    if (wantsCalm()) return setServings(12);
    const t = setInterval(() => {
      if (touched.current) return clearInterval(t);
      setServings((n) => {
        if (n >= 11) clearInterval(t);
        return Math.min(12, n + 1);
      });
    }, 170);
    return () => clearInterval(t);
  }, [seen]);

  const set = (n: number) => {
    touched.current = true;
    setServings(Math.min(MAX, Math.max(1, n)));
  };
  const { factor, groups } = scaleRecipe(dish.recipe, servings, {});
  // The ones that don't just multiply first: they are the point.
  const rows = groups.flatMap((g) => g.rows).toSorted((a, b) => Number(a.ingredient.scaleMode === 'linear') - Number(b.ingredient.scaleMode === 'linear')).slice(0, SHOWN);

  return (
    <div ref={box} className="grid items-center gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div>
        <div className="flex flex-wrap gap-3" role="group" aria-label="Recipe">
          {DISHES.map((d) => <button key={d.label} type="button" data-on={d === dish} aria-pressed={d === dish} onClick={() => { touched.current = true; setDish(d); }} className="tag inline-flex min-h-11 cursor-pointer items-center px-4 font-bold">{d.label}</button>)}
        </div>
        <p className="mt-6 flex items-end gap-4" aria-live="polite">
          <span key={servings} className="display lp-count text-[clamp(9rem,24vw,17rem)] leading-[0.78]! text-sun">{servings}</span>
          <span className="display pb-1 text-4xl">{servings === 1 ? 'plate' : 'plates'}</span>
        </p>
        <div className="mt-8 flex max-w-md items-center gap-4">
          <Button size="icon" className="size-12" aria-label="Fewer servings" disabled={servings <= 1} onClick={() => set(servings - 1)}><Minus aria-hidden /></Button>
          <Slider aria-label="Servings" min={1} max={MAX} step={1} value={[servings]} onValueChange={([n]) => set(n ?? 4)} />
          <Button size="icon" className="size-12" aria-label="More servings" disabled={servings >= MAX} onClick={() => set(servings + 1)}><Plus aria-hidden /></Button>
        </div>
      </div>

      <div className="on-ivory sheet p-5 shadow-[10px_10px_0_var(--sun)] sm:p-7">
        <div className="flex items-baseline justify-between gap-4 border-b-[3px] pb-3">
          <p className="display text-3xl">{dish.label}</p>
          <p className="text-right text-sm font-bold text-muted-foreground">If you just multiplied</p>
        </div>
        <ul>
          {rows.map(({ ingredient: i, amount, changed }) => {
            const plain = i.qty === null ? amount : formatAmount(i.qty * factor, i.unit);
            return (
              <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b-2 border-line py-2.5 last:border-0">
                <span className="text-[1.0625rem] leading-snug">
                  <span key={amount} className={cn('font-extrabold', changed && 'changed')}>{amount}</span> {i.name.split(',')[0]}
                  {i.scaleMode !== 'linear' && i.qty !== null && <span className="ml-2 inline-block rounded-md border-2 border-border px-1.5 py-px text-xs font-bold">{MODE_INFO[i.scaleMode].label}</span>}
                </span>
                {plain === amount ? <span className="text-sm font-semibold text-muted-foreground">the same</span> : <s className="text-base font-semibold text-muted-foreground decoration-2">{plain}</s>}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
