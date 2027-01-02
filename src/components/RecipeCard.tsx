import { ArrowRight, Clock, Users } from 'lucide-react';
import { fitWords, Lettering } from '@/components/Lettering';
import { Link } from '@/components/Link';
import { Sticker } from '@/components/Sticker';
import { clothFor, type Cloth } from '@/data/starters';
import { totalMinutes } from '@/lib/home';
import { LEVELS, recipeHref, type LibraryRecipe } from '@/lib/library';
import { stickerFor } from '@/lib/stickers';
import { cn } from '@/lib/utils';
import type { Recipe } from '@/types/recipe';

/** The colour field a poster's ground belongs to; bone is ivory's darker sheet. */
export const groundOf = (cloth: Cloth) => ({ sun: 'on-sun', ink: 'on-ink', ivory: 'on-ivory', bone: 'on-ivory' })[cloth];

/**
 * The cover of a recipe: its photo, or a poster with the title lettered on it and a sticker of something
 * that is in it. On a poster the title is the heading.
 */
export function RecipeCover({ recipe, heading, cloth, imprint, className, titleClassName }: { recipe: Recipe; heading?: 'h1' | 'h2'; cloth?: Cloth; imprint?: string; className?: string; titleClassName?: string }) {
  if (recipe.photoUrl) {
    return <img src={recipe.photoUrl} alt="" loading="lazy" className={cn('poster-card aspect-[4/3] w-full bg-muted object-cover', className)} />;
  }
  const Title = heading ?? 'p';
  const ground = cloth ?? clothFor(recipe);
  const long = recipe.title.length > 26;
  return (
    <div data-cloth={ground} className={cn('poster poster-card @container relative flex aspect-[4/3] w-full flex-col overflow-clip p-5', groundOf(ground), className)}>
      <Title aria-hidden={heading ? undefined : true} style={fitWords(recipe.title)} className={cn('display fit relative z-10 shrink-0', long ? '[--fit:2.5rem] sm:[--fit:2rem] xl:[--fit:2.375rem]' : '[--fit:3.25rem] sm:[--fit:2.5rem] xl:[--fit:3rem]', titleClassName)}>
        <Lettering text={recipe.title} />
      </Title>
      <div className="relative mt-auto flex items-end justify-between gap-3 pt-2">
        {imprint ? <span aria-hidden className="mb-0.5 max-w-[55%] -rotate-2 truncate bg-foreground px-2 py-1 text-xs font-bold text-background">{imprint}</span> : <span aria-hidden className="spatter mb-1 opacity-90" />}
        <Sticker name={stickerFor(recipe)} className="-mr-3 -mb-7 w-[42%] max-w-56 rotate-6" />
      </div>
    </div>
  );
}

export function MetaLine({ recipe, extra, className }: { recipe: Recipe; extra?: string; className?: string }) {
  const { minutes, about } = totalMinutes(recipe);
  return (
    <p className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold', className)}>
      {minutes > 0 && <span className="inline-flex items-center gap-1.5"><Clock aria-hidden className="size-4 stroke-[2.6]" />{about && 'About '}{minutes} min</span>}
      <span className="inline-flex items-center gap-1.5"><Users aria-hidden className="size-4 stroke-[2.6]" />Serves {recipe.baseServings}</span>
      {extra && <span className="min-w-0 truncate text-muted-foreground">{extra}</span>}
    </p>
  );
}

/** One recipe on the wall. `feature` pastes it up wide on desktop: poster left, words right. */
export function RecipeCard({ recipe, href, extra, cloth, imprint, feature = false }: { recipe: Recipe; href: string; extra?: string; cloth?: Cloth; imprint?: string; feature?: boolean }) {
  const poster = !recipe.photoUrl;
  const counts = recipe.blocks.reduce((n, b) => ({ ingredients: n.ingredients + (b.type === 'ingredient_group' ? b.ingredients.length : 0), steps: n.steps + (b.type === 'step' ? 1 : 0) }), { ingredients: 0, steps: 0 });
  return (
    <Link
      href={href}
      className={cn('poster-link group block outline-offset-8', feature && 'sm:grid sm:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] sm:items-center sm:gap-10 lg:gap-14')}
    >
      <RecipeCover
        recipe={recipe} cloth={cloth} imprint={imprint} heading={poster ? 'h2' : undefined}
        className={feature ? 'sm:aspect-[16/11] sm:p-8' : undefined}
        titleClassName={feature ? 'sm:[--fit:3.25rem] lg:[--fit:4.25rem] xl:[--fit:5rem]' : undefined}
      />
      <div className={cn('pt-5', feature && 'sm:pt-0')}>
        {!poster && (
          <h2 className={cn('display text-4xl wrap-anywhere', feature && 'sm:text-5xl lg:text-7xl')}>{recipe.title}</h2>
        )}
        {recipe.riddle && (
          <p className={cn('line-clamp-2 whitespace-pre-line italic', !poster && 'mt-2', feature && 'mt-4 sm:line-clamp-none lg:text-xl lg:leading-relaxed')}>
            {/* wall posters show the rhyme's first line whole; the feature shows all of it */}
            {feature ? recipe.riddle : recipe.riddle.split('\n')[0]!.replace(/[,;:]\s*$/, '')}
          </p>
        )}
        <MetaLine recipe={recipe} extra={extra} className={cn('mt-2', feature && 'sm:mt-5 sm:text-base')} />
        {feature && (
          <>
            <p className="mt-1 hidden text-muted-foreground sm:block">{counts.ingredients} {counts.ingredients === 1 ? 'ingredient' : 'ingredients'} · {counts.steps} {counts.steps === 1 ? 'step' : 'steps'}</p>
            <span className="slab mt-7 hidden h-12 items-center gap-2 rounded-lg bg-primary px-6 font-bold text-primary-foreground group-hover:-translate-px sm:inline-flex">Open recipe<ArrowRight aria-hidden className="size-5 stroke-[2.6] transition-transform group-hover:translate-x-1" /></span>
          </>
        )}
      </div>
    </Link>
  );
}

/** The library's wall: closer together than the cook's own, because there is a lot to look through. */
export const LIBRARY_WALL = 'grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-6 sm:gap-y-9 lg:grid-cols-4';

/** One library recipe, small: its photo or poster, then name, time and level. */
export function LibraryCard({ item: { recipe, level, cuisine } }: { item: LibraryRecipe }) {
  const { minutes, about } = totalMinutes(recipe);
  return (
    <Link href={recipeHref(recipe.id)} className="poster-link group block outline-offset-6">
      {recipe.photoUrl
        ? <img src={recipe.photoUrl} alt="" loading="lazy" className="poster-card aspect-[4/3] w-full bg-muted object-cover" />
        : <div data-cloth={clothFor(recipe)} className={cn('poster poster-card relative flex aspect-[4/3] w-full items-center justify-center overflow-clip', groundOf(clothFor(recipe)))}><Sticker name={stickerFor(recipe)} className="w-[46%] rotate-6" /></div>}
      <h3 className="mt-4 line-clamp-2 text-base leading-snug font-bold wrap-anywhere group-hover:underline sm:text-lg">{recipe.title}</h3>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm font-semibold text-muted-foreground">
        {minutes > 0 && <span className="inline-flex items-center gap-1"><Clock aria-hidden className="size-3.5 stroke-[2.6]" />{about && 'About '}{minutes < 120 ? `${minutes} min` : `${Number((minutes / 60).toFixed(1))} h`}</span>}
        {level > 0 && <span>{LEVELS[level]}</span>}
        {cuisine[0] && <span>{cuisine[0]}</span>}
      </p>
    </Link>
  );
}
