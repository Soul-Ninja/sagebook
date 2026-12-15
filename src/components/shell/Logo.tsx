import { cn } from '@/lib/utils';

/** Mark: an index card held by a red push pin, with a thread hanging from the pin. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('shrink-0', className)}>
      <rect x="5" y="7" width="22" height="19" rx="1.5" fill="#fbfaf6" transform="rotate(-4 16 16)" />
      <path d="M8 14.5h16" stroke="#eba7a2" strokeWidth="1.4" transform="rotate(-4 16 16)" />
      <path d="M9 19h11M9 22.5h8" stroke="#8f7a66" strokeWidth="1.2" strokeLinecap="round" transform="rotate(-4 16 16)" />
      <path d="M16 9c3 6 7 9 12 11" stroke="#b8322a" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <circle cx="16" cy="8.5" r="4" fill="#b8322a" />
      <circle cx="14.7" cy="7.2" r="1.2" fill="#ef8a80" />
    </svg>
  );
}

export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-heading font-bold tracking-tight', className)}>
      <LogoMark className={markClassName ?? 'size-8'} />
      Sagebook
    </span>
  );
}
