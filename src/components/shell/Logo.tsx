import { Lettering } from '@/components/Lettering';
import { cn } from '@/lib/utils';

/** Mark: a fat sage leaf in a sun dot, cut like a sticker. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn('shrink-0', className)}>
      <circle cx="24" cy="24" r="22" fill="#ffc800" stroke="#080808" strokeWidth="3" />
      <path d="M11 38Q5 13 37 9q5 30-23 27z" fill="#fffdf3" stroke="#080808" strokeWidth="3.2" strokeLinejoin="round" />
      <path d="M8 41Q17 27 30 17" fill="none" stroke="#080808" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M18 29l-1-8M24 22l0-7M20 28l8 0" fill="none" stroke="#080808" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

/** The name as street lettering, with the mark. Sized by font-size. */
export function Logo({ className, mark = true }: { className?: string; mark?: boolean }) {
  return (
    <span className={cn('display inline-flex items-center gap-[0.22em] whitespace-nowrap', className)}>
      {mark && <LogoMark className="size-[1.15em]" />}
      <Lettering cut text="Sagebook" />
    </span>
  );
}
