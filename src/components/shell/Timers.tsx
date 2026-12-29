import { BellRing, Timer as TimerIcon } from 'lucide-react';
import { Link } from '@/components/Link';
import { Button } from '@/components/ui/button';
import { useTimers } from '@/hooks/useTimers';
import { cn } from '@/lib/utils';
import { elapsedFraction, extendTimer, formatCountdown, isFinished, pauseTimer, remainingMs, removeTimer, resumeTimer, type Timer } from '@/services/timers';

/** The Sage's dial: twelve clock ticks round a ring that fills as the timer runs. Decorative; the countdown text carries the value. */
export function SageDial({ timer, now, className }: { timer: Timer; now: number; className?: string }) {
  const done = isFinished(timer, now);
  const used = done ? 1 : (elapsedFraction(timer, now) ?? 0);
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn('shrink-0', className)}>
      <circle cx="24" cy="24" r="22.5" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} x1="24" y1="2.5" x2="24" y2={i % 3 ? 5 : 7} stroke="currentColor" strokeOpacity={i % 3 ? 0.4 : 0.8} strokeWidth="1" transform={`rotate(${i * 30} 24 24)`} />
      ))}
      <circle cx="24" cy="24" r="15" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="3" />
      <circle
        cx="24" cy="24" r="15" fill="none" stroke={done ? 'var(--ink)' : 'currentColor'} strokeWidth="3" strokeLinecap="round"
        pathLength={1} strokeDasharray={`${used} 1`} transform="rotate(-90 24 24)"
        className="transition-[stroke-dasharray] duration-1000 ease-linear motion-reduce:transition-none"
      />
      <circle cx="24" cy="24" r="2.5" fill={done ? 'var(--ink)' : 'currentColor'} />
    </svg>
  );
}

/** One timer. `controls` adds +1 min / Pause / Stop (Cooking Mode); otherwise only a finished timer gets Dismiss. */
export function TimerRow({ timer, now, compact, controls }: { timer: Timer; now: number; compact?: boolean; controls?: boolean }) {
  const done = isFinished(timer, now);
  const paused = timer.endsAt === null && !done;
  return (
    // A finished timer is an alert until dismissed: announced, never auto-dismissed.
    <div
      role={done ? 'alert' : undefined}
      className={cn(
        'flex items-center gap-2 rounded-lg border-[3px]',
        // Running: yellow on black. Finished: the whole row flips to yellow and rings.
        done ? 'on-sun animate-[ring_700ms_ease-in-out_3] border-border motion-reduce:animate-none' : 'on-ink border-sun',
        compact ? 'shadow-[4px_4px_0_var(--drop)]' : '',
      )}
    >
      <Link
        href={`/cook/${encodeURIComponent(timer.recipeId)}`}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-2 px-3 py-1.5"
      >
        {controls ? (
          <SageDial timer={timer} now={now} className={cn('size-11 max-sm:hidden', !done && 'text-sun')} />
        ) : done ? (
          <BellRing aria-hidden className="size-4 shrink-0" />
        ) : (
          <TimerIcon aria-hidden className="size-4 shrink-0" />
        )}
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-bold">{timer.label}</span>
          <span className={cn('font-mono font-bold tabular-nums', !done && 'text-sun', controls ? 'text-xl' : 'text-base')}>
            {paused ? 'paused · ' : ''}
            {formatCountdown(remainingMs(timer, now))}
          </span>
        </span>
      </Link>
      {controls && (
        <>
          <Button variant="outline" className="h-11 shrink-0 px-2.5 text-sm" onClick={() => extendTimer(timer.id, 60_000)}>
            +1 min<span className="sr-only"> on {timer.label}</span>
          </Button>
          {!done && (
            <Button variant="outline" className="h-11 shrink-0 px-2.5 text-sm" onClick={() => (paused ? resumeTimer(timer.id) : pauseTimer(timer.id))}>
              {paused ? 'Resume' : 'Pause'}<span className="sr-only"> {timer.label}</span>
            </Button>
          )}
        </>
      )}
      {(done || controls) && (
        <Button variant={done ? 'default' : 'ghost'} className="mr-2 h-11 shrink-0 px-2.5 text-sm" onClick={() => removeTimer(timer.id)}>
          {done ? 'Dismiss' : 'Stop'}<span className="sr-only"> {timer.label} timer</span>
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
    <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex gap-2 lg:hidden [body[data-action-bar]_&]:bottom-[calc(8.5rem+env(safe-area-inset-bottom))]">
      <div className="min-w-0 flex-1">
        <TimerRow timer={first} now={now} compact />
      </div>
      {/* Same row, full height: a 44px+ target without making the chip taller (it must stay inside the scroll padding). */}
      {timers.length > 1 && (
        <Link
          href="/cook"
          className="flex min-h-12 on-ink min-w-12 items-center justify-center rounded-lg border-[3px] border-sun px-3 font-mono text-base font-bold text-sun shadow-[4px_4px_0_var(--drop)]"
          aria-label={`${timers.length - 1} more ${timers.length === 2 ? 'timer' : 'timers'}, open Cook`}
        >
          +{timers.length - 1}
        </Link>
      )}
    </div>
  );
}

/** Desktop sidebar: every timer. `small` = the icon strip, where a timer is its countdown; its session has the controls. */
export function TimersTray({ small = false }: { small?: boolean }) {
  const { timers, now } = useTimers();
  if (!timers.length) return null;
  return (
    <section aria-label="Timers">
      {!small && <h2 className="display pb-2 text-2xl text-current">Timers</h2>}
      <ul className="flex flex-col gap-2">
        {timers.map((t) => {
          const done = isFinished(t, now);
          return (
            <li key={t.id} role={small && done ? 'alert' : undefined}>
              {small ? (
                <Link
                  href={`/cook/${encodeURIComponent(t.recipeId)}`}
                  title={t.label}
                  className={cn('flex min-h-11 items-center justify-center rounded-md border-2 font-mono text-sm font-bold', done ? 'on-sun animate-[ring_700ms_ease-in-out_3] motion-reduce:animate-none' : 'border-sun text-sun')}
                >
                  <span className="sr-only">{t.label}: </span>{done ? <><BellRing aria-hidden className="size-5" /><span className="sr-only">finished</span></> : formatCountdown(remainingMs(t, now))}
                </Link>
              ) : <TimerRow timer={t} now={now} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
