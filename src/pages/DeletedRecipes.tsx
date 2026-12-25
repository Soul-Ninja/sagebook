import { Link } from '@/components/Link';
import { toastCommit, toastError } from '@/components/notify';
import { PageTitle } from '@/components/PageTitle';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useUser } from '@/hooks/useAuth';
import { useRecipes } from '@/hooks/useCookbook';
import { restoreRecipe } from '@/services/recipes';
import type { Recipe } from '@/types/recipe';

/** Tombstoned recipes: the honest recovery path behind every "Deleted … Undo" toast (UI-PLAN §2). */
export default function DeletedRecipes() {
  const user = useUser();
  const { recipes, status } = useRecipes(user.uid);
  const deleted = recipes.filter((r) => r.deleted).sort((a, b) => a.title.localeCompare(b.title));

  const onRestore = async (r: Recipe) => {
    try {
      toastCommit(await restoreRecipe(r.id), `Restored "${r.title}"`);
    } catch {
      toastError(`Couldn't restore "${r.title}". Try again.`);
    }
  };

  return (
    <>
      <PageTitle tone="ink" sticker="core">Deleted recipes</PageTitle>
      {status === 'loading' && !recipes.length ? (
        <Skeleton className="h-20" aria-label="Loading deleted recipes" />
      ) : !deleted.length ? (
        <p className="text-xl font-semibold">No deleted recipes.</p>
      ) : (
        <ul className="space-y-4">
          {deleted.map((r) => (
            <li key={r.id} className="flex items-center sheet justify-between gap-4 p-4">
              <Link href={`/r/${encodeURIComponent(r.id)}`} className="flex min-h-11 min-w-0 display flex-1 items-center text-2xl underline-offset-4 hover:underline sm:text-3xl" title={r.title}><span className="truncate">{r.title}</span></Link>
              <Button variant="outline" className="h-11 shrink-0" onClick={() => onRestore(r)}>Restore recipe<span className="sr-only"> {r.title}</span></Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
