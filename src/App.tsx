import { Link } from '@/components/Link';
import { PageErrorBoundary } from '@/components/PageErrorBoundary';
import { PageTitle } from '@/components/PageTitle';
import { Button } from '@/components/ui/button';
import { AppShell } from '@/components/shell/AppShell';
import { pageOf, useRoute } from '@/hooks/useRoute';
import { WORLD_OPEN } from '@/lib/world';
import CookbookHome from '@/pages/CookbookHome';
import { CookingSession, CookTab } from '@/pages/CookingMode';
import DeletedRecipes from '@/pages/DeletedRecipes';
import Discover from '@/pages/Discover';
import { Privacy, Terms } from '@/pages/Legal';
import RecipeDetail, { LibraryDetail, PostDetail } from '@/pages/RecipeDetail';
import RecipeEditorPage from '@/pages/RecipeEditor';
import Settings from '@/pages/Settings';
import SignIn from '@/pages/SignIn';
import ShareRecipe from '@/pages/ShareRecipe';
import World, { CookPage } from '@/pages/World';

const NotFound = () => (
  <>
    <PageTitle sticker="core">Page not found</PageTitle>
    <Button asChild className="h-12 justify-self-start px-6"><Link href="/recipes">Go to your recipes</Link></Button>
  </>
);

function Page() {
  const route = useRoute();
  const id = route.id ?? '';
  switch (route.name) {
    case 'home':
      return <CookbookHome />;
    case 'discover':
      return <Discover />;
    case 'deleted':
      return <DeletedRecipes />;
    case 'new':
      return <RecipeEditorPage />;
    case 'edit':
      return <RecipeEditorPage key={id} recipeId={id} />;
    case 'recipe':
      return <RecipeDetail key={id} recipeId={id} />;
    case 'share':
      return WORLD_OPEN ? <ShareRecipe key={id} recipeId={id} /> : <NotFound />;
    case 'world':
      return WORLD_OPEN ? <World /> : <NotFound />;
    case 'terms':
      return WORLD_OPEN ? <Terms /> : <NotFound />;
    case 'privacy':
      return WORLD_OPEN ? <Privacy /> : <NotFound />;
    case 'post':
      return WORLD_OPEN ? <PostDetail key={id} postId={id} /> : <NotFound />;
    case 'cookProfile':
      return WORLD_OPEN ? <CookPage key={id} uid={id} /> : <NotFound />;
    case 'starter':
      return <LibraryDetail key={id} id={id} />;
    case 'cook':
      return <CookTab />;
    case 'cookSession':
      return <CookingSession key={id} recipeId={id} />;
    case 'signin':
      return <SignIn />;
    case 'settings':
      return <Settings />;
    default:
      return <NotFound />;
  }
}

export default function App() {
  const page = pageOf(useRoute());
  return (
    <AppShell>
      <PageErrorBoundary key={page}>
        <Page />
      </PageErrorBoundary>
    </AppShell>
  );
}
