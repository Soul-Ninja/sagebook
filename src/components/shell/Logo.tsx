import { cn } from '@/lib/utils';

/** Mark: a single sage leaf, the herb the book is named for. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('shrink-0', className)}>
      <path d="M7 26C6 15 13 6 26 5c1 12-6 21-19 21z" fill="#0e6f78" />
      <path d="M7.5 25.5C12 19 16.5 14 22 9.5" stroke="#f6f3ec" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <path d="M12 20.5l-1.6-4.2M15.4 16.8l-.8-4.6M18.8 13.4l.2-3.8M14.2 18.8l4.4 1M17.6 15.2l4.2.4" stroke="#f6f3ec" strokeWidth="1" fill="none" strokeLinecap="round" opacity="0.75" />
    </svg>
  );
}

/** Wordmark: the leaf and "Sagebook" set in the serif. */
export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 leading-none', className)}>
      <LogoMark className={markClassName ?? 'size-7'} />
      <span className="font-heading tracking-tight">Sagebook</span>
    </span>
  );
}
