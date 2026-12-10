import { Link } from '@/components/Link';
import { AppShell } from '@/components/shell/AppShell';
import { useRoute, type RouteName } from '@/hooks/useRoute';

// Interim page stubs: each screen in docs/UI-PLAN.md §2–6 replaces its entry.
const TITLES: Record<RouteName, string> = {
  home: 'All recipes',
  deleted: 'Deleted recipes',
  new: 'Add recipe',
  recipe: 'Recipe',
  edit: 'Edit recipe',
  cook: 'Cook',
  cookSession: 'Cooking mode',
  settings: 'Settings',
  notFound: 'Page not found',
};

function PageStub({ name }: { name: RouteName }) {
  return (
    <>
      {/* tabIndex -1: the shell moves focus here on route change */}
      <h1 tabIndex={-1} className="text-2xl font-semibold outline-none">
        {TITLES[name]}
      </h1>
      {name === 'notFound' ? (
        <p className="mt-2">
          <Link href="/" className="underline">
            Go to your cookbook
          </Link>
        </p>
      ) : (
        <p className="mt-2 text-muted-foreground">This screen isn't built yet.</p>
      )}
    </>
  );
}

export default function App() {
  const route = useRoute();
  return (
    <AppShell>
      <PageStub name={route.name} />
    </AppShell>
  );
}
