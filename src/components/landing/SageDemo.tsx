import { useEffect, useRef, useState } from 'react';
import { RecipeSheet } from '@/components/RecipeSheet';
import { SageDots, SageWorking } from '@/components/SageDots';
import { Button } from '@/components/ui/button';
import { useSeen } from '@/hooks/useSeen';
import { servingsAsked } from '@/lib/chat';
import { applyChat, emptyDraft, scaleDraft, toTidied } from '@/lib/editor';
import { substitutesFor } from '@/lib/substitutes';
import { parseTidy } from '@/lib/tidy';
import { wantsCalm } from '@/services/prefs';
import type { Substitute } from '@/data/substitutes';

const ASKED = 'bhai 2 logo ke liye aloo gobi ki sabzi batao, thoda teekha aur pyaaz mat dalna';
// What the live Sage answered to that on 2 January 2027, word for word; some lines and steps are left out here.
const ANSWER = `TITLE: Spicy Aloo Gobi
SERVES: 2
PREP: 15
COOK: 20
INGREDIENTS:
- 250 g potatoes, peeled and cubed
- 250 g cauliflower, broken into florets
- 1 green chilli, chopped
- 2 cloves garlic, minced
- 1 tsp cumin seeds
- 1 tsp ground coriander
- ½ tsp turmeric
- 1 tsp salt
- 2 tbsp vegetable oil
METHOD:
1. Boil the potatoes: Put 250 g potato cubes and 300 ml water in a pot. Bring to a boil on high flame, then cook on medium flame for 5 minutes, until slightly tender. Drain the water.
2. Fry the cumin seeds: Heat 1 tbsp oil in a large pan on medium flame. Add 1 tsp cumin seeds and fry for 30 seconds, until they crackle.
3. Add cauliflower: Add 250 g cauliflower florets to the pan. Stir-fry on high flame for 3 minutes, until slightly tender.`;
const WORDS = ANSWER.split(/(?<=\s)/);
const DRAFT = applyChat(emptyDraft('demo', 'demo', 'demo'), parseTidy(ANSWER)!);

const NEXT = ['4 logo ke liye kar do', 'What can I use instead of green chilli?', 'Halve it'];

interface Said { cook: string; sage: string; swaps?: Substitute[] }

/** The Sage's panel and recipe sheet. The first answer is a recording; the follow-ups run the app's own code, which needs no AI. */
export function SageDemo() {
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box);
  const [written, setWritten] = useState(0); // words of the recording shown so far
  const [draft, setDraft] = useState(DRAFT);
  const [was, setWas] = useState<typeof DRAFT>();
  const [said, setSaid] = useState<Said[]>([]);
  const log = useRef<HTMLDivElement>(null);
  const done = written >= WORDS.length;

  useEffect(() => {
    if (!seen || done) return;
    if (wantsCalm()) return setWritten(WORDS.length);
    const t = setInterval(() => setWritten((n) => n + 2), 45);
    return () => clearInterval(t);
  }, [seen, done]);
  useEffect(() => {
    if (said.length) log.current!.scrollTo({ top: log.current!.scrollHeight, behavior: wantsCalm() ? 'auto' : 'smooth' });
  }, [said.length]);

  const ask = (text: string) => {
    const swap = substitutesFor(text);
    if (swap) return setSaid((all) => [...all, { cook: text, sage: `Instead of ${swap.name}, try:`, swaps: swap.swaps }]);
    const now = Number(draft.baseServings);
    const to = servingsAsked(text, now) ?? now; // half of one serving: nothing to do
    const hinglish = text.includes('logo');
    if (to !== now) {
      setWas(draft);
      setDraft(scaleDraft(draft, to));
    }
    setSaid((all) => [...all, { cook: text, sage: to === now ? (hinglish ? `Ye pehle se ${to} logon ke liye hai.` : `It already serves ${to}.`) : hinglish ? `Ho gaya, ab ye ${to} logon ke liye hai.` : `Here it is for ${to}.` }]);
  };

  const recipe = toTidied(draft);
  const live = parseTidy(WORDS.slice(0, written).join(''));
  const empty = { title: recipe.title, ingredients: [], steps: [] };

  return (
    <div ref={box} className="grid gap-y-8 lg:grid-cols-12 lg:items-start">
      <div className="on-ink sage-panel relative z-10 p-5 pb-6 sm:p-7 lg:col-span-6 lg:col-start-1 lg:row-start-1 lg:mt-20">
        <p className="display flex items-center gap-3 text-3xl text-sun"><SageDots icon="spark" className="size-8" />Ask the Sage</p>
        <div ref={log} tabIndex={0} role="log" aria-label="Example talk with the Sage" className="mt-5 max-h-80 space-y-5 overflow-y-auto overscroll-contain pr-2 [scrollbar-color:var(--sun)_transparent] [scrollbar-width:thin]">
          <Cook>{ASKED}</Cook>
          {done ? <p>Ye lo, Spicy Aloo Gobi! Amounts dekh lo, aur kuch badalna ho to bolo.</p> : <SageWorking doing="write">Writing the recipe</SageWorking>}
          {said.map((s, i) => (
            <div key={i} className="space-y-4">
              <Cook>{s.cook}</Cook>
              <p>{s.sage}</p>
              {s.swaps && <ul className="space-y-2.5">{s.swaps.map((x) => <li key={x.use}><strong className="text-sun">{x.use}</strong>: {x.how}</li>)}</ul>}
            </div>
          ))}
        </div>
        <p className="mt-6 font-bold">Now you try:</p>
        <ul className="mt-3 flex flex-wrap gap-2.5">
          {NEXT.map((t) => <li key={t}><Button type="button" variant="outline" disabled={!done} className="h-auto min-h-11 px-3.5 py-2 text-left text-base whitespace-normal" onClick={() => ask(t)}>{t}</Button></li>)}
        </ul>
      </div>
      <div tabIndex={0} role="region" aria-label="The recipe" className="sheet sheet-lift relative lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:max-h-[46rem] lg:overflow-y-auto lg:pl-[14%] lg:[scrollbar-color:var(--border)_transparent] lg:[scrollbar-width:thin]">
        <RecipeSheet recipe={done ? recipe : empty} live={done ? null : (live ?? empty)} was={was && toTidied(was)} />
      </div>
    </div>
  );
}

const Cook = ({ children }: { children: string }) => <p className="ml-auto w-fit max-w-[88%] rounded-lg bg-sun px-4 py-2.5 font-semibold text-ink"><span className="sr-only">You: </span>{children}</p>;
