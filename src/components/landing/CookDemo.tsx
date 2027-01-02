import { ChevronLeft, ChevronRight, TimerIcon, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StepText } from '@/components/StepText';
import { Button } from '@/components/ui/button';
import { starterById } from '@/data/starters';
import { clockText } from '@/lib/editor';
import { cn } from '@/lib/utils';
import type { StepBlock } from '@/types/recipe';

const DAL = starterById('starter-tadka-dal')!;
const STEPS = DAL.blocks.filter((b): b is StepBlock => b.type === 'step');

/** Cooking Mode on a phone: a real recipe's steps, and a timer that really counts. It opens on a step that has one. */
export function CookDemo() {
  const [at, setAt] = useState(1);
  const [left, setLeft] = useState<number | null>(null); // seconds on the timer; null = not started
  const running = left !== null && left > 0;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft((s) => (s ? s - 1 : s)), 1000);
    return () => clearInterval(t);
  }, [running]);
  const step = STEPS[at]!;

  return (
    <div className="lp-phone mx-auto w-full max-w-[23rem] rounded-[2.75rem] border-[3px] border-ink bg-ink p-3 shadow-[14px_14px_0_var(--sun-deep)]">
      <section aria-label="Cooking Mode, try it" className="on-ink flex h-[39rem] flex-col overflow-clip rounded-[2.1rem] border-2 border-[#38342a]">
        <p className="display px-5 pt-7 text-3xl text-sun">{DAL.title}</p>
        <ol aria-hidden className="mx-5 mt-5 flex gap-1.5">
          {STEPS.map((s, i) => <li key={s.id} className={cn('h-3 flex-1 -skew-x-12 rounded-[2px] border-2 transition-colors duration-200', i === at ? 'border-sun bg-sun' : i < at ? 'border-ivory bg-ivory' : 'border-border')} />)}
        </ol>
        <div key={at} className="lp-step flex-1 px-5 pt-5" aria-live="polite">
          <p className="display text-6xl text-sun">Step {at + 1} <span className="text-2xl text-muted-foreground">/ {STEPS.length}</span></p>
          <p className="mt-4 text-2xl leading-snug font-semibold"><StepText text={step.text} /></p>
          {step.timerSeconds && left === null && <Button className="mt-5 h-13 px-5 text-lg" onClick={() => setLeft(step.timerSeconds!)}><TimerIcon aria-hidden />Start <span className="font-mono">{clockText(step.timerSeconds)}</span> timer</Button>}
        </div>
        <div className="space-y-3 border-t-[3px] border-sun p-4">
          {left !== null && (
            <div className="flex items-center gap-3 rounded-lg border-[3px] border-sun py-1.5 pr-1.5 pl-4">
              <span className="font-mono text-2xl font-bold text-sun" role="timer">{clockText(left)}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{DAL.title}</span>
              <Button variant="ghost" size="icon" className="size-11" aria-label="Stop the timer" onClick={() => setLeft(null)}><X aria-hidden className="stroke-[3]" /></Button>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" className="h-14" disabled={at === 0} onClick={() => setAt(at - 1)}><ChevronLeft aria-hidden />Previous</Button>
            <Button className="h-14" disabled={at === STEPS.length - 1} onClick={() => setAt(at + 1)}>Next<ChevronRight aria-hidden /></Button>
          </div>
        </div>
      </section>
    </div>
  );
}
