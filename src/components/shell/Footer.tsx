import { Plus } from 'lucide-react';
import { Lettering } from '@/components/Lettering';
import { Link } from '@/components/Link';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Button } from '@/components/ui/button';
import type { RouteName } from '@/hooks/useRoute';
import { CONTACT_EMAIL, WORLD_OPEN } from '@/lib/world';

// Working screens (editor, share) keep their own action at the end; the World feed ends itself.
const WITHOUT: RouteName[] = ['new', 'edit', 'share', 'world'];
const SOURCE = 'https://github.com/Soul-Ninja/sagebook';

const COLUMNS: [title: string, links: [href: string, label: string][]][] = [
  ['Cookbook', [['/', 'All recipes'], ['/new', 'Add a recipe'], ['/cook', 'Cooking Mode'], ['/deleted', 'Deleted recipes']]],
  ...(WORLD_OPEN ? [['The World', [['/world', 'Shared recipes'], ['/settings#profile', 'Your cook profile'], ['/terms', 'Rules for sharing']]]] satisfies typeof COLUMNS : []),
  ['Sagebook', [
    ['/settings', 'Settings'],
    ['/settings#data', 'Download your data'],
    ...(CONTACT_EMAIL ? [[`mailto:${CONTACT_EMAIL}`, 'Write to us']] satisfies [string, string][] : []),
    [SOURCE, 'Source code'],
  ]],
];

const LINK = 'inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline lg:min-h-9';
const Item = ({ href, children }: { href: string; children: string }) =>
  href.startsWith('/') ? <Link href={href} className={LINK}>{children}</Link> : <a href={href} {...(href.startsWith('http') && { target: '_blank', rel: 'noopener noreferrer' })} className={LINK}>{children}</a>;

/** The end of the wall: where to go next, the small print, and the name along the bottom edge. Clears the phone's tab bar. */
export function Footer({ route }: { route: RouteName }) {
  if (WITHOUT.includes(route)) return <div className="h-[calc(5rem+env(safe-area-inset-bottom))] lg:h-0" />;
  return (
    <footer className="band on-sun overflow-clip border-t-[3px] px-4 pt-14 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-8 lg:pt-16 lg:pb-0 xl:px-12">
      <div className="mx-auto max-w-[66rem]">
        <div className="grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
          <div>
            <p className="display max-w-[12ch] text-5xl">What's cooking next?</p>
            <p className="mt-3 max-w-[34ch] text-lg">Your recipes, scaled for any crowd and cooked hands‑free.</p>
            <Button asChild className="mt-6 h-12 px-6"><Link href="/new"><Plus aria-hidden className="stroke-[3]" />Add a recipe</Link></Button>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-9 sm:grid-cols-3">
            {COLUMNS.map(([title, links]) => (
              <div key={title}>
                <h2 className="display text-2xl">{title}</h2>
                <ul className="mt-2">
                  {links.map(([href, label]) => <li key={href}><Item href={href}>{label}</Item></li>)}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-x-7 gap-y-1 border-t-[3px] pt-4 text-base">
          <p className="mr-auto py-2">Free to use, no adverts. © {new Date().getFullYear()} Sagebook</p>
          {WORLD_OPEN && <><Item href="/terms">Terms of Use</Item><Item href="/privacy">Privacy</Item></>}
          <ThemeToggle label className="lg:min-h-9" />
        </div>

        {/* The name stands on the bottom edge of the page, cut off by it. Decoration: the links above say where you are. */}
        <p aria-hidden className="display mt-10 text-center text-[clamp(3.25rem,19vw,8rem)] whitespace-nowrap lg:-mb-[0.16em] lg:text-[clamp(7.5rem,16vw,14.25rem)]"><Lettering cut text="Sagebook" /></p>
      </div>
    </footer>
  );
}
