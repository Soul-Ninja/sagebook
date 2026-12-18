import { ArrowRight, Clock, Users } from 'lucide-react';
import { Link } from '@/components/Link';
import { clothFor, type Cloth } from '@/data/starters';
import { totalMinutes } from '@/lib/home';
import { cn } from '@/lib/utils';
import type { Recipe } from '@/types/recipe';

/**
 * The cover of a recipe: its photo, or a bookcloth jacket with the title set on it.
 * With a jacket the title lives on the cover, so it carries the heading.
 */
export function RecipeCover({ recipe, heading, cloth, imprint, className, titleClassName }: { recipe: Recipe; heading?: 'h1' | 'h2'; cloth?: Cloth; imprint?: string; className?: string; titleClassName?: string }) {
  if (recipe.photoUrl) {
    return <img src={recipe.photoUrl} alt="" loading="lazy" className={cn('feed-cover aspect-[4/3] w-full rounded-lg bg-muted object-cover', className)} />;
  }
  const Title = heading ?? 'p';
  return (
    <div data-cloth={cloth ?? clothFor(recipe)} className={cn('jacket feed-cover aspect-[4/3] w-full flex-col justify-between rounded-lg p-5 sm:p-6', className)}>
      <Title aria-hidden={heading ? undefined : true} className={cn('shrink-0 font-heading leading-[1.06]', recipe.title.length > 28 ? 'text-[1.75rem] sm:text-[1.5rem] lg:text-[1.25rem]' : 'text-[2.125rem] sm:text-[1.75rem] lg:text-[1.4375rem]', 'tracking-tight wrap-anywhere', titleClassName)}>
        {recipe.title}
      </Title>
      {imprint && (
        <span aria-hidden className="mt-3 flex shrink-0 items-center gap-3 text-xs font-semibold opacity-80">
          <span className="h-px flex-1 bg-current opacity-40" />
          <span className="max-w-[70%] truncate">{imprint}</span>
        </span>
      )}
    </div>
  );
}

export function MetaLine({ recipe, extra, className }: { recipe: Recipe; extra?: string; className?: string }) {
  return (
    <p className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground', className)}>
      <span className="inline-flex items-center gap-1.5"><Clock aria-hidden className="size-4" />{totalMinutes(recipe)} min</span>
      <span className="inline-flex items-center gap-1.5"><Users aria-hidden className="size-4" />Serves {recipe.baseServings}</span>
      {extra && <span className="min-w-0 truncate">{extra}</span>}
    </p>
  );
}

/** One recipe in the feed. `feature` lays it out wide on desktop: cover left, words right. */
export function RecipeCard({ recipe, href, extra, cloth, imprint, feature = false }: { recipe: Recipe; href: string; extra?: string; cloth?: Cloth; imprint?: string; feature?: boolean }) {
  const jacket = !recipe.photoUrl;
  const counts = recipe.blocks.reduce((n, b) => ({ ingredients: n.ingredients + (b.type === 'ingredient_group' ? b.ingredients.length : 0), steps: n.steps + (b.type === 'step' ? 1 : 0) }), { ingredients: 0, steps: 0 });
  return (
    <Link
      href={href}
      className={cn(
        'feed-card group block rounded-lg outline-offset-4',
        feature && 'sm:grid sm:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] sm:items-end sm:gap-8 lg:gap-12',
      )}
    >
      <RecipeCover recipe={recipe} cloth={cloth} imprint={imprint} heading={jacket ? 'h2' : undefined} titleClassName={feature ? 'sm:text-[2.25rem] lg:text-[3rem]' : undefined} />
      <div className={cn('pt-4', feature && 'sm:pt-0')}>
        {!jacket && (
          <h2 className={cn('font-heading text-2xl leading-tight tracking-tight wrap-anywhere group-hover:underline group-hover:decoration-1', feature && 'lg:text-[2.75rem] lg:leading-[1.05]')}>
            {recipe.title}
          </h2>
        )}
        {recipe.riddle && (
          <p className={cn('mt-1 line-clamp-2 whitespace-pre-line text-muted-foreground italic', jacket && 'mt-0', feature && 'sm:line-clamp-none lg:text-xl lg:leading-relaxed')}>
            {/* grid cards show the rhyme's first line whole; the feature shows all of it */}
            {feature ? recipe.riddle : recipe.riddle.split('\n')[0]!.replace(/[,;:]\s*$/, '')}
          </p>
        )}
        <MetaLine recipe={recipe} extra={extra} className={cn('mt-2', feature && 'sm:mt-4')} />
        {feature && (
          <>
            <p className="mt-1 hidden text-sm text-muted-foreground sm:block">{counts.ingredients} ingredients · {counts.steps} steps</p>
            <span className="mt-6 hidden items-center gap-2 font-semibold sm:inline-flex">Open recipe<ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" /></span>
          </>
        )}
      </div>
    </Link>
  );
}
