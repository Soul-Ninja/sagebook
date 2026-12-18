import { Link } from '@/components/Link';
import { PageErrorBoundary } from '@/components/PageErrorBoundary';
import { PageTitle } from '@/components/PageTitle';
import { AppShell } from '@/components/shell/AppShell';
import { useRoute } from '@/hooks/useRoute';
import CookbookHome from '@/pages/CookbookHome';
import { CookingSession, CookTab } from '@/pages/CookingMode';
import DeletedRecipes from '@/pages/DeletedRecipes';
import RecipeDetail, { StarterDetail } from '@/pages/RecipeDetail';
import RecipeEditorPage from '@/pages/RecipeEditor';
import Settings from '@/pages/Settings';

function Page() {
  const route = useRoute();
  const id = route.id ?? '';
  switch (route.name) {
    case 'home':
      return <CookbookHome />;
    case 'deleted':
      return <DeletedRecipes />;
    case 'new':
      return <RecipeEditorPage />;
    case 'edit':
      return <RecipeEditorPage key={id} recipeId={id} />;
    case 'recipe':
      return <RecipeDetail key={id} recipeId={id} />;
    case 'starter':
      return <StarterDetail key={id} starterId={id} />;
    case 'cook':
      return <CookTab />;
    case 'cookSession':
      return <CookingSession key={id} recipeId={id} />;
    case 'settings':
      return <Settings />;
    default:
      return (
        <>
          <PageTitle>Page not found</PageTitle>
          <Link href="/" className="inline-flex min-h-11 items-center underline">Go to your cookbook</Link>
        </>
      );
  }
}

export default function App() {
  const { url } = useRoute();
  return (
    <AppShell>
      <PageErrorBoundary key={url}>
        <Page />
      </PageErrorBoundary>
    </AppShell>
  );
}
