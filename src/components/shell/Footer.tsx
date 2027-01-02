import { Link } from '@/components/Link';
import { Logo } from '@/components/shell/Logo';
import type { RouteName } from '@/hooks/useRoute';
import { CONTACT_EMAIL, WORLD_OPEN } from '@/lib/world';

// Working screens (editor, share) keep their own action at the end; the World feed ends itself.
const WITHOUT: RouteName[] = ['new', 'edit', 'share', 'world'];
const LINKS: [string, string][] = [
  ['/welcome', 'What Sagebook does'],
  ['/deleted', 'Deleted recipes'],
  ...(WORLD_OPEN ? [['/terms', 'Terms of Use'], ['/privacy', 'Privacy']] satisfies [string, string][] : []),
];
const LINK = 'inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline';

/** The end of the wall, kept small: the name and the links the navigation doesn't have. Clears the phone's tab bar and a running timer above it. */
export function Footer({ route }: { route: RouteName }) {
  if (WITHOUT.includes(route)) return <div className="h-[calc(5rem+env(safe-area-inset-bottom))] lg:h-0" />;
  return (
    <footer className="band on-sun border-t-[3px] px-4 pt-6 pb-[calc(9rem+env(safe-area-inset-bottom))] sm:px-8 lg:pb-6 xl:px-12">
      <div className="mx-auto flex max-w-[66rem] flex-wrap items-center gap-x-8 gap-y-2">
        <p className="mr-auto py-1"><Logo mark={false} className="text-[2.75rem]" /></p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-7">
            {LINKS.map(([href, label]) => <li key={href}><Link href={href} className={LINK}>{label}</Link></li>)}
            {CONTACT_EMAIL && <li><a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>Write to us</a></li>}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
