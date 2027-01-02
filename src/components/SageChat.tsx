import { ArrowDown, Check, Square, Undo2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from '@/components/Link';
import { MetaLine } from '@/components/RecipeCard';
import { SageDots, SageWorking } from '@/components/SageDots';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useOnline } from '@/hooks/useOnline';
import type { ChatMessage, useSageChat } from '@/hooks/useSageChat';
import { recipeHref } from '@/lib/library';
import { swapsIn } from '@/lib/substitutes';
import { afterIdeas, changesFor, openers } from '@/lib/suggestions';
import type { TidiedRecipe } from '@/lib/tidy';
import { cn } from '@/lib/utils';
import { KEYS, readLocal } from '@/services/device';
import { getPrefs } from '@/services/prefs';
import type { Recipe } from '@/types/recipe';

/** Talk with the Sage while the recipe fills in beside it. `recipe` = what it holds now and `own` = the cook's saved recipes, both for the suggestions. */
export function SageChat({ chat, recipe, own, blank, centred = false, sheetId }: { chat: ReturnType<typeof useSageChat>; recipe: TidiedRecipe; own: Recipe[]; blank: boolean; /** Alone in the middle of an empty page. */ centred?: boolean; sheetId: string }) {
  const online = useOnline();
  const [text, setText] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const { messages, busy, saying, live } = chat;

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages.length, saying]);
  useEffect(() => {
    if (messages.length) form.current?.scrollIntoView({ block: 'nearest' }); // the next message is typed here
  }, [messages.length, busy]);

  useEffect(() => {
    if (chat.typed) setText(chat.typed);
  }, [chat.typed]);

  const send = (question: string) => {
    if (!question.trim() || busy) return;
    void chat.send(question);
    setText('');
  };

  // What goes to the AI, and that it can be wrong, is in Settings and on the Privacy page.
  const hint = !online ? 'You’re offline. Swaps and cookbook search still work.' : chat.remaining !== undefined && chat.remaining <= 5 ? `${chat.remaining} ${chat.remaining === 1 ? 'question' : 'questions'} left today.` : '';
  const suggestions = chat.idea
    ? afterIdeas(chat.idea)
    : blank
      ? openers({ now: new Date(), recipes: own, about: getPrefs().aboutCook, asked: readLocal<string[]>(KEYS.foods, []) })
      : changesFor({ title: recipe.title, ingredients: recipe.ingredients, servings: recipe.servings, steps: recipe.steps.length, swap: recipe.ingredients.map((l) => swapsIn(l)?.name).find(Boolean) });

  return (
    <section aria-labelledby="sage-chat" className="on-ink sage-panel flex flex-col p-4 pb-6 sm:p-5 sm:pb-6">
      <h2 id="sage-chat" className={cn('display flex items-center gap-3 text-sun', centred ? 'justify-center text-4xl sm:text-5xl' : 'text-3xl')}><SageDots icon="spark" className={centred ? 'size-9 sm:size-11' : 'size-8'} />{blank ? 'What shall we cook?' : 'Ask the Sage'}</h2>

      {messages.length === 0 && (
        <p className={cn('mt-2 text-base', centred && 'text-center text-lg')}>{blank ? 'Ask for ideas, name a dish, or paste a recipe or link.' : 'Ask anything, or say what to change.'}</p>
      )}

      <ol ref={log} role="log" aria-label="Your talk with the Sage" aria-busy={busy} tabIndex={messages.length ? 0 : undefined} className="space-y-5 overflow-y-auto overscroll-contain [scrollbar-color:var(--sun)_transparent] [scrollbar-width:thin] not-empty:mt-4 xl:pr-3 xl:max-h-[calc(100dvh-30rem)] xl:min-h-0">
        {messages.map((m) => <Message key={m.id} message={m} chat={chat} blank={blank} sheetId={sheetId} onSend={send} />)}
        {busy && (
          <li className="max-w-[60ch] text-base">
            {saying && <p className="whitespace-pre-line">{saying}</p>}
            <div className={cn(saying && 'mt-3')}>
              {live ? <SageWorking doing="write">Writing the recipe</SageWorking> : saying ? null : chat.reading ? <SageWorking doing="link">{chat.reading}</SageWorking> : <SageWorking doing="think">Thinking</SageWorking>}
            </div>
          </li>
        )}
      </ol>

      <form ref={form} className="mt-4 scroll-mb-44 lg:scroll-mb-10" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <Label htmlFor="sage-text" className="sr-only">Message to the Sage</Label>
        {/* One box: the words, and under them the button that sends them. */}
        <div className="rounded-lg border-[2.5px] border-input bg-card transition-[box-shadow,border-color] focus-within:border-sun focus-within:shadow-[4px_4px_0_var(--drop)]">
          <Textarea
            id="sage-text"
            value={text}
            rows={blank && !messages.length ? 3 : 2}
            maxLength={12_000}
            placeholder={blank ? 'e.g. chicken curry for 2, no cream' : 'e.g. what can I use instead of cream?'}
            aria-describedby={hint ? 'sage-hint' : undefined}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // Enter sends where there is a real keyboard; on a phone it stays a new line.
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(pointer: fine)').matches) {
                e.preventDefault();
                send(text);
              }
            }}
            className="max-h-60 resize-none border-0 bg-transparent px-4 pt-3 text-lg outline-none focus-visible:translate-y-0 focus-visible:shadow-none"
          />
          <div className="flex items-center justify-end gap-3 p-2">
            {blank && (
              <>
                <input ref={file} type="file" accept="video/*,image/*" className="hidden" onChange={(e) => {
                  const picked = e.target.files?.[0];
                  e.target.value = ''; // the same file can be picked again
                  if (picked) void chat.sendFile(picked);
                }} />
                <Button type="button" variant="outline" className="mr-auto h-12 px-4" disabled={busy || !online} onClick={() => file.current?.click()}><SageDots icon="plus" className="size-5!" /> Add file</Button>
              </>
            )}
            {busy
              ? <Button type="button" size="icon" className="size-12 shrink-0" aria-label="Stop the Sage" onClick={chat.stop}><Square aria-hidden className="size-4 fill-current" /></Button>
              : <Button type="submit" size="icon" className="size-12 shrink-0" aria-label="Send" disabled={!text.trim()}><SageDots icon="up" className="size-6!" /></Button>}
          </div>
        </div>
        {hint && <p id="sage-hint" className={cn('mt-3 text-sm text-muted-foreground', centred && 'text-center')}>{hint}</p>}
      </form>

      {!busy && !text && (
        <ul aria-label="Suggestions" className={cn('mt-3 -mx-4 flex gap-2 overflow-x-auto px-4 pb-1.5 [scrollbar-width:none] sm:mx-0 sm:mt-4 sm:flex-wrap sm:overflow-visible sm:p-0', centred && 'sm:justify-center')}>
          {suggestions.map((s) => (
            <li key={s} className="shrink-0 sm:shrink"><Button type="button" variant="outline" className="h-11 px-3 text-sm sm:h-auto sm:min-h-11 sm:py-2 sm:text-left sm:whitespace-normal" onClick={() => send(s)}>{s}</Button></li>
          ))}
        </ul>
      )}

      <Dialog open={Boolean(chat.signIn)} onOpenChange={chat.closeSignIn}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sign in to keep going</DialogTitle>
            <DialogDescription>Free, with {chat.signIn === 'files' ? '3 videos or photos' : '30 questions'} a day.{chat.proposal && ' Keep your last change first.'}</DialogDescription>
          </DialogHeader>
          <Button className="h-12 w-full" asChild><Link href={`/signin?next=${encodeURIComponent(location.pathname + location.search)}`}>Sign in</Link></Button>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** The cook's say on a proposed change; also at the top of the recipe itself. */
export function KeepOrDiscard({ chat }: { chat: ReturnType<typeof useSageChat> }) {
  return (
    <>
      <Button type="button" className="h-11" disabled={chat.busy} onClick={chat.keep}><Check aria-hidden className="stroke-[3]" /> Keep</Button>
      <Button type="button" variant="outline" className="h-11" disabled={chat.busy} onClick={chat.discard}><X aria-hidden className="stroke-[3]" /> Discard</Button>
    </>
  );
}

function Message({ message: m, chat, blank, sheetId, onSend }: { message: ChatMessage; chat: ReturnType<typeof useSageChat>; blank: boolean; sheetId: string; onSend: (text: string) => void }) {
  if (m.who === 'cook') {
    const long = m.text.length > 400;
    return (
      <li className="ml-auto w-fit max-w-[85%] rounded-lg bg-sun px-4 py-2.5 text-base font-semibold wrap-anywhere whitespace-pre-line text-ink">
        <span className="sr-only">You: </span>{long ? `${m.text.slice(0, 300).trimEnd()}…` : m.text}
      </li>
    );
  }
  const c = m.change;
  return (
    <li className="max-w-[60ch] text-base">
      <p className={cn('whitespace-pre-line', m.retry && 'font-semibold')}><span className="sr-only">The Sage: </span>{m.text}</p>

      {m.swaps && (
        <ul className="mt-3 space-y-5">
          {m.swaps.swaps.map((s) => (
            <li key={s.use}>
              {blank ? <strong className="text-sun">{s.use}</strong> : (
                <Button variant="outline" className="h-auto min-h-11 px-3 py-2 text-left whitespace-normal" disabled={chat.busy} onClick={() => onSend(`Use ${s.use} instead of ${m.swaps!.name} (${s.how.split('.')[0]}).`)}>Use {s.use}</Button>
              )}
              <span className={blank ? '' : 'mt-1.5 block'}>{blank ? `: ${s.how}` : s.how[0]!.toUpperCase() + s.how.slice(1)}</span>
            </li>
          ))}
        </ul>
      )}

      {m.found && m.found.length > 0 && (
        <ul className="mt-3 space-y-3">
          {m.found.map(({ recipe: r, why }) => (
            <li key={r.id}>
              <Link href={recipeHref(r.id)} className="group flex items-start gap-3 rounded-lg border-[2.5px] border-sun p-3 hover:bg-secondary">
                {r.photoUrl && <img src={r.photoUrl} alt="" loading="lazy" className="size-16 shrink-0 rounded-[4px] object-cover" />}
                <div className="min-w-0 flex-1">
                  <strong className="block text-lg leading-tight wrap-anywhere text-sun group-hover:underline">{r.title}</strong>
                  {why && <span className="mt-1 block text-sm">{why}</span>}
                  <MetaLine recipe={r} className="mt-1.5" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {m.found && m.next && blank && m === chat.messages.at(-1) && (
        <Button variant="outline" className="mt-3 h-11" disabled={chat.busy} onClick={() => onSend(m.next!.text)}>{m.next.label}</Button>
      )}

      {c && !c.first && (
        <ul className="mt-2 space-y-1 font-semibold">
          {c.added.length + c.removed.length > 8 && <li>{Math.max(c.added.length, c.removed.length)} ingredients changed</li>}
          {c.added.length > 0 && c.added.length + c.removed.length <= 8 && <li><span className="text-sun">In:</span> {c.added.join('; ')}</li>}
          {c.removed.length > 0 && c.added.length + c.removed.length <= 8 && <li><span className="text-sun">Out:</span> {c.removed.join('; ')}</li>}
          {c.servings && <li><span className="text-sun">Now serves:</span> {c.servings}</li>}
          {c.steps > 0 && <li>{c.steps} {c.steps === 1 ? 'step' : 'steps'} changed</li>}
          {c.notes && <li>Notes changed</li>}
        </ul>
      )}
      {(c || m.join === 'confirm' || (m.retry && !m.join)) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {c?.pending && m === chat.newest && <KeepOrDiscard chat={chat} />}
          {c && (c.pending || chat.canUndo(m)) && m === chat.newest && m.next && <Button variant="outline" className="h-11" disabled={chat.busy} onClick={() => onSend(m.next!.text)}>{m.next.label}</Button>}
          {c && <Button variant="outline" className="h-11 xl:hidden" asChild><a href={`#${sheetId}`}><ArrowDown aria-hidden /> See the recipe</a></Button>}
          {c && chat.canUndo(m) && <Button variant="outline" className="h-11" onClick={() => chat.undo(m)}><Undo2 aria-hidden /> Undo</Button>}
          {m.join === 'confirm' && <Button className="h-11" asChild><Link href="/settings#account">My account</Link></Button>}
          {m.retry && !m.join && <Button variant="outline" className="h-11" disabled={chat.busy} onClick={() => onSend(m.retry!)}>Try again</Button>}
        </div>
      )}
    </li>
  );
}
