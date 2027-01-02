// The public landing page: what Sagebook is, shown by running it. Every demo uses the app's own code and recipes.
// It loads without Firebase (Root.tsx), so nothing here may import services that need an account.
import { ArrowRight } from 'lucide-react';
import { createContext, useContext, useEffect, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { CookDemo } from '@/components/landing/CookDemo';
import { PosterMaker } from '@/components/landing/PosterMaker';
import { SageDemo } from '@/components/landing/SageDemo';
import { ScaleDemo } from '@/components/landing/ScaleDemo';
import { Drips, Lettering } from '@/components/Lettering';
import { Link } from '@/components/Link';
import { RecipeCover } from '@/components/RecipeCard';
import { Logo } from '@/components/shell/Logo';
import { Sticker } from '@/components/Sticker';
import { ThemeToggle } from '@/components/ThemeToggle';
import { TileGlobe } from '@/components/TileGlobe';
import { Button } from '@/components/ui/button';
import { STARTERS } from '@/data/starters';
import type { StickerName } from '@/lib/stickers';
import { cn } from '@/lib/utils';
import { CONTACT_EMAIL, WORLD_OPEN } from '@/lib/world';
import { KEYS, readLocal } from '@/services/device';
import '@/landing.css';

const SECTIONS: [id: string, label: string][] = [['scale', 'Scaling'], ['sage', 'The Sage'], ['cook', 'Cooking'], ...(WORLD_OPEN ? [['world', 'World'] satisfies [string, string]] : [])];

const Enter = createContext<() => void>(() => {});
/** Into the cookbook (Root.tsx). */
function Start({ children, ...props }: Omit<ComponentProps<typeof Link>, 'href'>) {
  const enter = useContext(Enter);
  return <Link href="/" onClick={() => { enter(); scrollTo({ top: 0, behavior: 'instant' }); }} {...props}>{children}</Link>;
}

/** `children`: one line of the heading, or several that must break where they are written. */
const H2 = ({ id, className, children }: { id: string; className?: string; children: string | string[] }) => (
  <h2 id={`${id}-title`} className={cn('display text-[clamp(3.25rem,13vw,5.5rem)] lg:text-[clamp(5rem,8.2vw,7.5rem)]', className)}>{[children].flat().map((line, i) => <span key={line} className="block">{i > 0 && ' '}<Lettering text={line} /></span>)}</h2>
);

export default function Landing({ onEnter }: { onEnter: () => void }) {
  useEffect(() => {
    document.title = 'Sagebook: a cookbook that knows how to cook';
    return () => void (document.title = 'Sagebook');
  }, []);
  return (
    <Enter value={onEnter}><div className="lp">
      <Header />
      <main className="page overflow-x-clip">
        <Hero />
        <Statement />
        <Scaling />
        <Sage />
        <Cooking />
        <WaysIn />
        {WORLD_OPEN && <World />}
        <Finale />
      </main>
      <Footer />
    </div></Enter>
  );
}

function Header() {
  return (
    <header className="on-ink sticky top-0 z-40 px-4 sm:px-8 xl:px-12">
      <div className="mx-auto flex h-16 max-w-[76rem] items-center gap-2">
        <a href="#top" aria-label="Sagebook, top of the page" className="inline-flex min-h-11 items-center rounded-md"><Logo className="text-[1.75rem] sm:text-[2rem]" /></a>
        <nav aria-label="On this page" className="mx-auto hidden lg:block">
          <ul className="flex gap-1">{SECTIONS.map(([id, label]) => <li key={id}><a href={`#${id}`} className="inline-flex min-h-11 items-center rounded-md px-4 font-bold underline-offset-4 hover:text-sun hover:underline">{label}</a></li>)}</ul>
        </nav>
        <ThemeToggle className="ml-auto rounded-md hover:text-sun lg:ml-0" />
        {!readLocal(KEYS.member, false) && <Link href="/signin" className="hidden min-h-11 items-center rounded-md px-3 font-bold underline-offset-4 hover:text-sun hover:underline sm:inline-flex">Sign in</Link>}
        <Button asChild className="h-11 px-4"><Start><span>Open<span className="max-sm:sr-only"> Sagebook</span></span></Start></Button>
      </div>
    </header>
  );
}

const ROWS = [[0, 1, 2], [6, 4, 5], [7, 3, 0]].map((row) => row.map((i) => STARTERS[i]!));

function Hero() {
  return (
    <section id="top" aria-labelledby="hero-title" className="band bleed on-sun">
      <div className="relative z-10 grid pt-12 sm:pt-16 lg:min-h-[min(46rem,calc(100svh-4rem))] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:pt-0">
        <div className="relative z-10 lg:py-20">
          <h1 id="hero-title" aria-label="A cookbook that knows how to cook" className="display text-[clamp(3.6rem,16.4vw,7rem)] whitespace-nowrap lg:text-[clamp(5.6rem,8.3vw,7.6rem)]">
            {['A cookbook', 'that knows', 'how to cook'].map((line) => <span key={line} aria-hidden className="block"><Lettering cut text={line} /></span>)}
          </h1>
          <p className="mt-7 max-w-[34ch] text-xl leading-snug font-medium">Scale any recipe without ruining it. Ask for a new one in your own words. Then cook it with your hands free.</p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Button asChild className="h-14 px-7 text-lg"><Start>Start cooking<ArrowRight aria-hidden className="size-5! stroke-[2.8]" /></Start></Button>
            <Button asChild variant="outline" className="h-14 px-6 text-lg"><a href="#scale">See it work</a></Button>
          </div>
          {!readLocal(KEYS.member, false) && <p className="mt-5 font-semibold">Free. No account needed to begin.</p>}
        </div>
        {/* Real recipes from the app, as it letters them. */}
        <div aria-hidden inert className="pointer-events-none relative h-[23rem] max-lg:-mx-8 max-lg:mt-10 sm:h-[29rem] lg:h-full">
          <div className="lp-wall absolute left-2 [--lp-poster:12rem] max-lg:top-0 sm:[--lp-poster:15rem] lg:top-1/2 lg:-translate-y-1/2 lg:left-44 lg:[--lp-poster:16rem]">
            {ROWS.map((row, r) => <div key={r} className="lp-row">{row.map((recipe) => <div key={recipe.id}><RecipeCover recipe={recipe} /></div>)}</div>)}
          </div>
        </div>
      </div>
      <Drips className="text-sun" />
    </section>
  );
}

// Round the words, on no grid: [sticker, where and how big, how far it travels, how it turns].
const AROUND: [StickerName, string, string, string][] = [
  ['garlic', 'top-16 left-0 w-28 sm:w-36 lg:top-20 lg:left-[3%] lg:w-52', '3rem', '-14deg'],
  ['shaker', 'top-14 right-2 w-28 sm:w-36 lg:top-14 lg:right-[5%] lg:w-52', '5rem', '12deg'],
  ['egg', 'top-[46%] -left-[7%] w-44 max-lg:hidden', '2rem', '18deg'],
  ['lemon', 'top-[44%] -right-[6%] w-44 max-lg:hidden', '4rem', '-16deg'],
  ['chilli', 'bottom-8 left-4 w-28 sm:w-36 lg:bottom-10 lg:left-[11%] lg:w-48', '4rem', '16deg'],
  ['whisk', 'bottom-4 right-0 w-32 sm:w-40 lg:bottom-4 lg:right-[10%] lg:w-52', '2.5rem', '-14deg'],
];

function Statement() {
  return (
    <section aria-labelledby="statement-title" className="relative py-52 lg:pt-52 lg:pb-60">
      {AROUND.map(([name, where, far, turn]) => <div key={name} className={cn('lp-float pointer-events-none absolute', where)} style={{ '--far': far, '--turn': turn } as CSSProperties}><Sticker name={name} /></div>)}
      <div className="relative z-10 mx-auto max-w-4xl text-center">
        <h2 id="statement-title" className="display text-[clamp(3.5rem,14.5vw,6rem)] lg:text-[8.5rem]"><Lettering text="Twice the people isn't twice the salt" /></h2>
        <p className="mx-auto mt-8 max-w-[46ch] text-xl leading-relaxed">Flour doubles. Garlic, chilli and baking powder don't, and you can't crack one and a half eggs. Sagebook knows which is which.</p>
      </div>
    </section>
  );
}

function Scaling() {
  return (
    <section id="scale" aria-labelledby="scale-title" className="bleed on-ink pt-20 pb-28 lg:pt-28 lg:pb-36">
      <div className="mb-14 flex flex-wrap items-end justify-between gap-x-12 gap-y-5 lg:mb-16">
        <H2 id="scale">Scale it</H2>
        <p className="max-w-[38ch] text-lg leading-relaxed">Slide from a quiet dinner to a wedding. Every ingredient grows the way a cook would grow it, and tells you why.</p>
      </div>
      <ScaleDemo />
      <Drips className="text-ink" />
    </section>
  );
}

function Sage() {
  return (
    <section id="sage" aria-labelledby="sage-title" className="pt-40 pb-32 lg:pt-52 lg:pb-44">
      <div className="mb-12 ml-auto max-w-3xl lg:mb-4 lg:text-right">
        <H2 id="sage">Say it how you say it</H2>
        <p className="mt-6 max-w-[44ch] text-lg leading-relaxed lg:ml-auto">English, Hindi or Hinglish. The Sage writes the whole recipe: amounts, flame, minutes, and what done looks like.</p>
      </div>
      <SageDemo />
      <p className="mt-6 text-muted-foreground lg:text-right">A real answer, shortened to fit. In the app the Sage writes yours. It's an AI, so check amounts and allergens before you cook.</p>
    </section>
  );
}

const KITCHEN: [title: string, text: string][] = [
  ['The screen stays on', "No more waking your phone with a doughy thumb."],
  ['Timers keep their time', 'Start one, switch apps, come back. It is still right.'],
  ['One step at a time', 'Big enough to read from the other side of the stove.'],
];

function Cooking() {
  return (
    <section id="cook" aria-labelledby="cook-title" className="band bleed on-sun py-20 lg:py-0">
      <div className="grid items-center gap-x-20 gap-y-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="relative z-10 max-lg:order-last lg:-my-16"><CookDemo /></div>
        <div className="lg:py-32">
          <H2 id="cook" className="lg:text-[clamp(4.25rem,6.8vw,6.25rem)]">{['Hands full?', 'Good.']}</H2>
          <dl className="mt-10">
            {KITCHEN.map(([title, text]) => (
              <div key={title} className="lp-line border-t-[3px] py-5">
                <dt className="display text-3xl sm:text-4xl">{title}</dt>
                <dd className="mt-1.5 text-lg">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

const WAYS: { label: string; what: string; lean: number; at: string; sticker: StickerName }[] = [
  { label: 'Name a dish', what: 'Say "dal for 4, not too spicy" and get a full recipe to cook from or argue with.', lean: -3, at: 'lg:ml-[18%]', sticker: 'bowl' },
  { label: 'Paste a message', what: 'The one your aunt sent in capitals. The Sage tidies it and adds nothing of its own.', lean: 4, at: 'lg:ml-[2%]', sticker: 'bread' },
  { label: 'A web page', what: 'Paste the link. The ingredients and steps come across, without the life story.', lean: -5, at: 'lg:ml-[38%]', sticker: 'lemon' },
  { label: 'A YouTube video', what: 'When the description holds the recipe, it is written up and the video stays with it.', lean: 2, at: 'lg:ml-[10%]', sticker: 'pancakes' },
  { label: 'A photo', what: 'A cookbook page or a handwritten card. Amounts it had to guess are marked.', lean: -2, at: 'lg:ml-[46%]', sticker: 'jar' },
  { label: 'Your own video', what: 'Up to 3 minutes from your phone. The Sage watches, listens and writes it down.', lean: 6, at: 'lg:ml-[24%]', sticker: 'pan' },
  { label: 'By hand', what: 'Type it your way. "1½ cups flour, sifted" is understood as you write it.', lean: -4, at: 'lg:ml-[6%]', sticker: 'whisk' },
];

function WaysIn() {
  const [way, setWay] = useState(WAYS[0]!);
  return (
    <section aria-labelledby="ways-title" className="grid gap-x-16 gap-y-12 py-32 lg:grid-cols-2 lg:items-center lg:py-52">
      <div>
        <H2 id="ways" className="lg:text-[clamp(3.75rem,5.9vw,5.4rem)]">{['Every recipe', 'gets in']}</H2>
        <div aria-live="polite" className="mt-10 flex min-h-36 items-start gap-6">
          <div key={way.label} className="lp-step w-28 shrink-0 sm:w-40"><Sticker name={way.sticker} className="-rotate-6" /></div>
          <div>
            <h3 className="display text-4xl">{way.label}</h3>
            <p className="mt-3 max-w-[36ch] text-lg leading-relaxed">{way.what}</p>
          </div>
        </div>
      </div>
      <ul className="flex flex-wrap gap-3 lg:flex-col lg:gap-1.5">
        {WAYS.map((w, i) => (
          <li key={w.label} className={w.at}>
            <button
              type="button" aria-pressed={w === way} onClick={() => setWay(w)} onPointerEnter={(e) => e.pointerType === 'mouse' && setWay(w)}
              style={{ '--lean': `${w.lean}deg`, '--from': i % 2 ? '7rem' : '-7rem' } as CSSProperties}
              className={cn('lp-tag slab inline-flex min-h-12 cursor-pointer items-center rounded-lg px-5 text-lg font-bold lg:min-h-16 lg:px-8 lg:text-2xl', w === way ? 'bg-sun text-ink' : i % 3 === 1 ? 'bg-foreground text-background' : 'bg-card')}
            >{w.label}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function World() {
  return (
    <section id="world" aria-labelledby="world-title" className="bleed on-ink">
      {/* The globe sizes itself by its field; on a phone it gets a wider one, so it still fills the width. */}
      <div aria-hidden className="absolute! inset-y-0 [grid-column:auto]! max-sm:-right-16 max-sm:w-[56rem] sm:max-lg:right-0 sm:max-lg:w-[80rem] lg:inset-x-0"><TileGlobe /></div>
      <div className="relative z-10 pt-24 pb-72 sm:pb-80 lg:max-w-[56%] lg:pt-36 lg:pb-44">
        <H2 id="world">Feed the world</H2>
        <p className="mt-7 max-w-[40ch] text-lg leading-relaxed">Share a recipe and it goes up on the World wall. Other cooks can like it, reply, or save a copy that still carries your name.</p>
        <p className="mt-4 max-w-[40ch] text-lg leading-relaxed font-bold text-sun">Until you share it, a recipe is yours alone.</p>
        <Button asChild className="mt-9 h-14 px-7 text-lg"><Link href="/world">See what's cooking<ArrowRight aria-hidden className="size-5! stroke-[2.8]" /></Link></Button>
      </div>
    </section>
  );
}

const FACTS = ['Free to use', 'No adverts', 'No card', 'Works offline', 'Installs from the browser', 'Your data, to download'];

function Finale() {
  return (
    <section aria-labelledby="finale-title" className="bleed">
      <div className="bleed-phone relative z-20 -mt-7 h-14">
        <div className="lp-strip on-sun border-y-[3px]">
          <ul className="flex w-max gap-10 px-8 py-3 text-xl font-extrabold">
            {[...FACTS, ...FACTS, ...FACTS].map((f, i) => <li key={i} aria-hidden={i >= FACTS.length || undefined} className="flex items-center gap-10">{f}<span aria-hidden className="size-3 rotate-45 bg-ink" /></li>)}
          </ul>
        </div>
      </div>
      <div className="pt-24 pb-32 lg:pt-32 lg:pb-44">
        <PosterMaker>
          <H2 id="finale" className="lg:text-[clamp(4.5rem,6.6vw,6.25rem)]">What goes up first?</H2>
          <p className="mt-5 max-w-[36ch] text-lg leading-relaxed">No photo needed. Every recipe gets its own poster, with a sticker of what's in it.</p>
        </PosterMaker>
      </div>
    </section>
  );
}

const FOOT: [title: string, links: [href: string, label: string][]][] = [
  ['Cookbook', [['/new', 'Add a recipe'], ['/cook', 'Cooking Mode'], ['/settings', 'Settings']]],
  ...(WORLD_OPEN ? [['The World', [['/world', 'Shared recipes'], ['/terms', 'Terms of Use'], ['/privacy', 'Privacy']]] satisfies (typeof FOOT)[number]] : []),
  ['Sagebook', [['https://github.com/Soul-Ninja/sagebook', 'Source code'], ...(CONTACT_EMAIL ? [[`mailto:${CONTACT_EMAIL}`, 'Write to us'] satisfies [string, string]] : [])]],
];
const FOOT_LINK = 'inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline';
const FootLink = ({ href, children }: { href: string; children: ReactNode }) =>
  href.startsWith('/') ? <Link href={href} className={FOOT_LINK}>{children}</Link> : <a href={href} {...(href.startsWith('http') && { target: '_blank', rel: 'noopener noreferrer' })} className={FOOT_LINK}>{children}</a>;

function Footer() {
  return (
    <footer className="band on-sun overflow-clip border-t-[3px] px-4 pt-20 sm:px-8 lg:pt-28 xl:px-12">
      <div className="mx-auto max-w-[66rem]">
        <div className="grid gap-x-12 gap-y-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)] lg:items-end">
          <div>
            <h2 className="display text-[clamp(3.25rem,13vw,6.5rem)]"><Lettering text="What's cooking tonight?" /></h2>
            <Button asChild className="mt-9 h-16 px-9 text-xl"><Start>Start cooking<ArrowRight aria-hidden className="size-6! stroke-[2.8]" /></Start></Button>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-9 sm:grid-cols-3">
            {FOOT.map(([title, links]) => (
              <div key={title}>
                <h3 className="display text-2xl">{title}</h3>
                <ul className="mt-2">{links.map(([href, label]) => <li key={href}><FootLink href={href}>{label}</FootLink></li>)}</ul>
              </div>
            ))}
          </nav>
        </div>
        <p className="mt-16 border-t-[3px] pt-5">© {new Date().getFullYear()} Sagebook</p>
        {/* The name stands on the bottom edge of the page, cut off by it. */}
        <p aria-hidden className="display mt-10 -mb-[0.14em] text-center text-[clamp(4.5rem,21vw,15.5rem)] whitespace-nowrap"><Lettering cut text="Sagebook" /></p>
      </div>
    </footer>
  );
}
