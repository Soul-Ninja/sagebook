import { Lettering } from '@/components/Lettering';
import { Link } from '@/components/Link';
import type { RouteName } from '@/hooks/useRoute';
import { WORLD_OPEN } from '@/lib/world';
import { cn } from '@/lib/utils';

// Working screens (editor, share) keep their own action at the end; the World feed ends itself.
const WITHOUT: RouteName[] = ['new', 'edit', 'share', 'world'];
const LINKS = [
  ['/', 'Your cookbook'],
  ['/deleted', 'Deleted recipes'],
  ['/settings', 'Settings'],
  ...(WORLD_OPEN ? [['/terms', 'Terms of Use'], ['/privacy', 'Privacy']] : []),
] as [string, string][];

/** The end of the wall: the name, as large as the screen allows, and the quiet links. Clears the phone's tab bar. */
export function Footer({ route }: { route: RouteName }) {
  if (WITHOUT.includes(route)) return <div className="h-[calc(5rem+env(safe-area-inset-bottom))] lg:h-0" />;
  return (
    <footer className={cn('on-sun overflow-clip border-t-[3px] border-ink px-4 pt-10 sm:px-8 xl:px-12', 'pb-[calc(9rem+env(safe-area-inset-bottom))] lg:pb-10')}>
      <div className="mx-auto flex max-w-6xl flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <p className="display text-[clamp(4.5rem,21vw,10rem)] lg:text-[clamp(6rem,12vw,11rem)]"><Lettering cut text="Sagebook" /></p>
        <nav aria-label="Footer" className="shrink-0">
          <ul className="grid grid-cols-2 gap-x-8 sm:flex sm:flex-wrap lg:block lg:text-right">
            {LINKS.map(([href, label]) => (
              <li key={href}><Link href={href} className="inline-flex min-h-11 items-center font-bold underline-offset-4 hover:underline">{label}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
