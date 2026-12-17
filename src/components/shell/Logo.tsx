import { cn } from '@/lib/utils';

/** Mark: an open recipe book under a small analysis ring with a crimson spark. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('shrink-0', className)}>
      <circle cx="16" cy="12" r="9.5" fill="none" stroke="#5ce6f2" strokeWidth="1" strokeOpacity="0.9" />
      <circle cx="16" cy="12" r="6.5" fill="none" stroke="#5ce6f2" strokeWidth="0.8" strokeDasharray="1.5 2" strokeOpacity="0.7" />
      <path d="M16 4.5 L17 11 L16 12 L15 11 Z" fill="#e5354d" />
      <path d="M3.5 17.5c4-1.6 8.5-1.2 12.5 1.2 4-2.4 8.5-2.8 12.5-1.2v9c-4-1.6-8.5-1.2-12.5 1.2-4-2.4-8.5-2.8-12.5-1.2z" fill="#ece8f5" />
      <path d="M16 18.7v9" stroke="#0d1219" strokeWidth="1" />
      <path d="M6.5 20.5c2.4-.6 4.8-.4 7 .6M6.5 23.5c2.4-.6 4.8-.4 7 .6M18.5 21.1c2.2-1 4.6-1.2 7-.6M18.5 24.1c2.2-1 4.6-1.2 7-.6" stroke="#8d87a6" strokeWidth="0.9" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Wordmark in the spirit of a hand-lettered magic recipe book: SAGE in drawn capitals, "book" in a small hand. */
export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 leading-none', className)}>
      <LogoMark className={markClassName ?? 'size-8'} />
      <span aria-hidden className="inline-flex items-baseline gap-0.5">
        <span className="font-heading font-bold tracking-wide">SAGE</span>
        <span className="font-hand text-[0.7em] text-sage italic">book</span>
      </span>
      <span className="sr-only">Sagebook</span>
    </span>
  );
}
