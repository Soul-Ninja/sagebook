import { ArrowRight } from 'lucide-react';
import { LibraryCard } from '@/components/RecipeCard';
import { Link } from '@/components/Link';
import { Skeleton } from '@/components/ui/skeleton';
import type { LibraryRecipe } from '@/lib/library';
import { cn } from '@/lib/utils';

/** A row of library recipes with the way to the rest: slides sideways on phones, one line of cards on wider screens. `items` null = still loading. */
export function LibraryShelf({ id, title, href, more, items, className }: { id: string; title: string; href: string; /** What the link opens, in words. */ more: string; items: LibraryRecipe[] | null; className?: string }) {
  const CARD = 'w-44 shrink-0 snap-start scroll-ml-4 sm:w-auto sm:nth-[n+4]:hidden lg:nth-[n+4]:block';
  return (
    <section aria-labelledby={id} className={className}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <h2 id={id} className="display text-4xl sm:text-5xl">{title}</h2>
        <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 font-bold underline-offset-4 hover:underline">{more}<ArrowRight aria-hidden className="size-4.5 stroke-[3]" /></Link>
      </div>
      <ul className={cn('-mx-4 mt-3 flex snap-x gap-4 overflow-x-auto px-4 pt-1 pb-3 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-6 sm:overflow-visible sm:px-0 lg:grid-cols-4')}>
        {items ? items.slice(0, 4).map((r) => <li key={r.recipe.id} className={CARD}><LibraryCard item={r} /></li>) : [0, 1, 2, 3].map((i) => <li key={i} aria-hidden className={CARD}><Skeleton className="aspect-[4/3]" /></li>)}
      </ul>
    </section>
  );
}
