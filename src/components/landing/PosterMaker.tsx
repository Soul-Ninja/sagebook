import { useEffect, useRef, useState, type ReactNode } from 'react';
import { RecipeCover } from '@/components/RecipeCard';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { STARTERS } from '@/data/starters';
import { useSeen } from '@/hooks/useSeen';
import { wantsCalm } from '@/services/prefs';

const FIRST = "Nani's lemon pickle";

/** Type a dish and get its poster, from the code that makes them in the app. Types one itself the first time. */
export function PosterMaker({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box);
  const [name, setName] = useState('');
  const touched = useRef(false);
  useEffect(() => {
    if (!seen || touched.current) return;
    if (wantsCalm()) return setName(FIRST);
    let n = 0;
    const t = setInterval(() => {
      if (touched.current || ++n > FIRST.length) return clearInterval(t);
      setName(FIRST.slice(0, n));
    }, 75);
    return () => clearInterval(t);
  }, [seen]);

  const title = name.trim() || 'Your dish';
  // Coloured by its first letters, as a new recipe is by its id, so it holds still while the rest is typed.
  const recipe = { ...STARTERS[0]!, id: `poster-${title.slice(0, 3).toLowerCase()}`, title, blocks: [] };
  return (
    <div ref={box} className="grid items-center gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="lp-poster max-lg:order-last"><RecipeCover recipe={recipe} className="sm:aspect-[16/12] sm:p-9" titleClassName="[--fit:4rem]! sm:[--fit:6rem]! xl:[--fit:6.75rem]!" /></div>
      <div>
        {children}
        <Label htmlFor="poster-name" className="mt-8 mb-2 text-base font-bold">Name a dish</Label>
        <Input id="poster-name" value={name} maxLength={40} autoComplete="off" placeholder="e.g. Sunday biryani" onFocus={() => { touched.current = true; }} onChange={(e) => { touched.current = true; setName(e.target.value); }} className="h-15 border-[3px] px-4 text-xl font-semibold shadow-[4px_4px_0_var(--drop)]" />
      </div>
    </div>
  );
}
