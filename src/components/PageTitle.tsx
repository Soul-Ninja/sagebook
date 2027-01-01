import type { ReactNode } from 'react';
import { Drips, Lettering } from '@/components/Lettering';
import { Sticker } from '@/components/Sticker';
import type { StickerName } from '@/lib/stickers';
import { cn } from '@/lib/utils';

const GROUND = { sun: ['on-sun', 'text-sun'], ink: ['on-ink', 'text-ink'] } as const;

/**
 * The page's colour field: the <h1> as lettering, optional intro and actions, a sticker leaning in from the
 * right, and paint running into the page below. tabIndex -1: the shell moves focus here on route changes.
 */
export function PageTitle({ children, intro, actions, tone = 'sun', sticker, art }: { children: string; intro?: ReactNode; actions?: ReactNode; tone?: keyof typeof GROUND; sticker?: StickerName; /** Drawn behind the words, which then get a taller field. */ art?: ReactNode }) {
  const [ground, paint] = GROUND[tone];
  return (
    <header className={cn('band bleed mb-24', ground)}>
      {art}
      <div className={cn('relative z-20 flex min-h-36 flex-wrap items-end justify-between gap-x-6 gap-y-4 pt-8 pb-6 sm:min-h-48 sm:pt-12 lg:min-h-56', art && 'lg:min-h-88')}>
        <div className={cn('min-w-0', sticker && 'max-w-[calc(100%-6.5rem)] sm:max-w-[calc(100%-12rem)]')}>
          <h1 tabIndex={-1} className="display text-[clamp(3rem,12vw,7.5rem)] outline-none lg:text-[clamp(4.5rem,8vw,7.5rem)]"><Lettering cut={children.length <= 18} text={children} /></h1>
          {intro && <div className="mt-4 max-w-xl text-lg">{intro}</div>}
        </div>
        {actions && <div className="relative z-10 flex shrink-0 items-center gap-3">{actions}</div>}
        {sticker && <Sticker name={sticker} className="drift absolute right-0 bottom-0 w-24 translate-y-1/4 rotate-6 sm:w-44" />}
      </div>
      <Drips className={paint} />
    </header>
  );
}
