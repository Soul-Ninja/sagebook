import { BellRing, Timer as TimerIcon } from 'lucide-react';
import { Link } from '@/components/Link';
import { Button } from '@/components/ui/button';
import { useTimers } from '@/hooks/useTimers';
import { cn } from '@/lib/utils';
import { formatCountdown, isFinished, remainingMs, removeTimer, type Timer } from '@/services/timers';

function TimerRow({ timer, now, compact }: { timer: Timer; now: number; compact?: boolean }) {
  const done = isFinished(timer, now);
  return (
    // A finished timer is an alert until dismissed: announced, never auto-dismissed.
    <div
      role={done ? 'alert' : undefined}
      className={cn(
        'flex items-center gap-2 rounded-md border',
        done ? 'border-destructive bg-destructive/10' : 'bg-background',
        compact ? 'shadow-lg' : '',
      )}
    >
      <Link
        href={`/cook/${encodeURIComponent(timer.recipeId)}`}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-2 px-3 py-1.5"
      >
        {done ? <BellRing aria-hidden className="size-4 shrink-0" /> : <TimerIcon aria-hidden className="size-4 shrink-0" />}
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{timer.label}</span>
          <span className="text-sm tabular-nums text-muted-foreground">
            {timer.endsAt === null && !done ? 'paused · ' : ''}
            {formatCountdown(remainingMs(timer, now))}
          </span>
        </span>
      </Link>
      {done && (
        <Button variant="ghost" className="mr-1 h-11" onClick={() => removeTimer(timer.id)}>
          Dismiss<span className="sr-only"> {timer.label} timer</span>
        </Button>
      )}
    </div>
  );
}

/** Mobile: the most urgent timer above the bottom nav; tap → its Cooking Mode session. */
export function TimerChip() {
  const { timers, now } = useTimers();
  const first = timers[0];
  if (!first) return null;
  return (
    <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 lg:hidden">
      <TimerRow timer={first} now={now} compact />
      {timers.length > 1 && (
        <Link href="/cook" className="mt-1 block text-right text-xs text-muted-foreground underline">
          {timers.length - 1} more {timers.length === 2 ? 'timer' : 'timers'}
        </Link>
      )}
    </div>
  );
}

/** Desktop sidebar: every timer. */
export function TimersTray() {
  const { timers, now } = useTimers();
  if (!timers.length) return null;
  return (
    <section aria-labelledby="sidebar-timers" className="mt-auto">
      <h2 id="sidebar-timers" className="px-3 pb-1 text-xs font-medium text-muted-foreground uppercase">
        Timers
      </h2>
      <ul className="flex flex-col gap-2">
        {timers.map((t) => (
          <li key={t.id}>
            <TimerRow timer={t} now={now} />
          </li>
        ))}
      </ul>
    </section>
  );
}
