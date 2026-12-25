import { ChevronDown, Loader2, MoreVertical, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Link } from '@/components/Link';
import { toastCommit } from '@/components/notify';
import { PageTitle } from '@/components/PageTitle';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useUser } from '@/hooks/useAuth';
import { useRecipe } from '@/hooks/useCookbook';
import { useCookbooks } from '@/hooks/useCookbooks';
import { useOnline } from '@/hooks/useOnline';
import { useRecipeEditor, type EditorTarget } from '@/hooks/useRecipeEditor';
import { navigate, useRoute } from '@/hooks/useRoute';
import { formatAmount } from '@/engine/format';
import { scaleQty } from '@/engine/scaler';
import * as E from '@/lib/editor';
import { importFromLink } from '@/services/importer';
import { tidyRecipe } from '@/services/sage';
import { estimateMinutes } from '@/lib/duration';
import type { TidiedRecipe } from '@/lib/tidy';
import { MODE_INFO, TASTE_LABELS } from '@/lib/scaling';
import type { ScaleMode, TasteTag } from '@/types/recipe';

const BLOCK_LABELS: Record<E.BlockType, string> = {
  ingredient_group: 'Ingredients group',
  step: 'Step',
  video_clip: 'Video clip',
  note: 'Note',
  taste_tip: 'Taste tip',
};

/** /new and /r/:id/edit: resolves what to edit, then hands over to the editor. */
export default function RecipeEditorPage({ recipeId }: { recipeId?: string }) {
  const user = useUser();
  const { search } = useRoute();
  const { cookbooks, loaded } = useCookbooks(user.uid);
  const editing = useRecipe(recipeId ?? '');

  if (!recipeId) {
    const wanted = search.get('cookbook');
    const cookbookId = cookbooks.find((c) => c.id === wanted)?.id ?? cookbooks[0]?.id;
    if (!loaded || !cookbookId) return <EditorSkeleton title="Add recipe" />;
    return <Editor target={{ kind: 'new', authorId: user.uid, cookbookId }} />;
  }
  if (editing.status === 'loading') return <EditorSkeleton title="Edit recipe" />;
  if (!editing.recipe) {
    return (
      <>
        <PageTitle sticker="core">Recipe not found</PageTitle>
        <Button asChild className="h-12 justify-self-start px-6"><Link href="/">Go to your cookbook</Link></Button>
      </>
    );
  }
  if (editing.recipe.deleted) {
    return (
      <>
        <PageTitle sticker="whisk">Edit recipe</PageTitle>
        <p>This recipe is deleted. Restore it before editing.</p>
        <Link href={`/r/${encodeURIComponent(editing.recipe.id)}`} className="inline-flex min-h-11 items-center underline">Go to the recipe</Link>
      </>
    );
  }
  return <Editor key={editing.recipe.id} target={{ kind: 'edit', recipe: editing.recipe }} />;
}

/** UI-PLAN §3 "Import from a link": fills the draft, or explains why not and keeps the link as the source. */
function ImportFromLink({ update }: { update: (change: (d: E.EditorDraft) => E.EditorDraft) => void }) {
  const online = useOnline();
  const [link, setLink] = useState('');
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');

  const onImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!link.trim() || importing) return;
    setImporting(true);
    setError('');
    const r = await importFromLink(link);
    setImporting(false);
    if (!r.ok) {
      setError(E.importErrorMessage(r.error, 'status' in r ? r.status : undefined));
      if (r.error !== 'bad_url') update((d) => ({ ...d, sourceUrl: link.trim() }));
      return;
    }
    let before: E.EditorDraft | undefined;
    update((d) => {
      before = d;
      return E.applyImport(d, r);
    });
    const message = r.recipe ? `Imported "${r.recipe.title || 'recipe'}" — check the amounts` : 'Added the video — type the ingredients and steps below.';
    toast(message, { action: { label: 'Undo', onClick: () => before && update(() => before!) } });
  };

  return (
    <form onSubmit={onImport} className="sheet mb-6 p-5">
      <Label htmlFor="import-link" className="display mb-3 text-3xl">Import from a link</Label>
      <div className="flex gap-3">
        <Input
          id="import-link"
          type="url"
          inputMode="url"
          placeholder="Recipe page or YouTube link"
          value={link}
          readOnly={importing}
          onChange={(e) => setLink(e.target.value)}
          aria-describedby="import-hint"
          aria-invalid={error ? true : undefined}
          className="h-11 min-w-0 flex-1"
        />
        <Button type="submit" variant="outline" className="h-11 shrink-0" disabled={!online || importing || !link.trim()} aria-busy={importing}>
          {importing && <Loader2 aria-hidden className="size-4 animate-spin" />}
          Import
        </Button>
      </div>
      <p id="import-hint" role={error ? 'alert' : undefined} className={error ? 'mt-3 text-base font-semibold text-destructive' : 'mt-3 text-base text-muted-foreground'}>
        {error || (online ? 'Or type the recipe below.' : 'Importing needs a connection. You can type the recipe below.')}
      </p>
    </form>
  );
}

/**
 * Phase 4A: paste messy recipe text, the Sage proposes a tidy recipe, the cook accepts or discards it.
 * Nothing reaches the draft until "Use this recipe"; Undo is offered after.
 */
function AskTheSage({ update }: { update: (change: (d: E.EditorDraft) => E.EditorDraft) => void }) {
  const online = useOnline();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [proposal, setProposal] = useState<{ recipe: TidiedRecipe; remaining?: number } | null>(null); // no `remaining` = still being written
  const stop = useRef<AbortController>(null);
  useEffect(() => () => stop.current?.abort(), []);

  const onAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError('');
    setProposal(null);
    stop.current = new AbortController();
    const r = await tidyRecipe(text, (recipe) => setProposal({ recipe }), stop.current.signal);
    setBusy(false);
    setProposal(r.ok ? { recipe: r.recipe, remaining: r.remaining } : null);
    if (!r.ok) setError(E.tidyErrorMessage(r.error));
  };

  const onAccept = () => {
    if (!proposal) return;
    let before: E.EditorDraft | undefined;
    update((d) => {
      before = d;
      return E.applyTidy(d, proposal.recipe);
    });
    toast(`Filled in "${proposal.recipe.title || 'recipe'}" — check the amounts`, { action: { label: 'Undo', onClick: () => before && update(() => before!) } });
    setProposal(null);
    setText('');
  };

  const estimate = proposal ? estimateMinutes(proposal.recipe.steps) : 0;

  return (
    <section aria-labelledby="sage-tidy" className="mb-14">
      <form onSubmit={onAsk} className="on-ink sage-panel p-5 pb-6">
        <Label htmlFor="sage-text" id="sage-tidy" className="display mb-3 text-3xl text-sun">Or paste a recipe for the Sage to tidy</Label>
        <Textarea
          id="sage-text"
          value={text}
          rows={4}
          maxLength={12_000}
          readOnly={busy}
          placeholder="Notes, a message from family, a page's text…"
          onChange={(e) => setText(e.target.value)}
          aria-describedby="sage-hint"
          className="text-base"
        />
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="submit" className="h-11" disabled={!online || busy || !text.trim()} aria-busy={busy}>
            {busy && <Loader2 aria-hidden className="size-4 animate-spin" />}
            {busy ? (proposal ? 'The Sage is writing…' : 'The Sage is reading…') : 'Ask the Sage to tidy'}
          </Button>
          {busy && <Button type="button" variant="ghost" className="h-11" onClick={() => stop.current?.abort()}>Stop</Button>}
        </div>
        <p id="sage-hint" role={error ? 'alert' : undefined} className={error ? 'mt-3 text-base font-semibold text-destructive' : 'mt-3 text-base text-muted-foreground'}>
          {error || (online ? "Your text goes to Cloudflare's AI to be tidied. You check it before anything changes." : 'The Sage needs a connection.')}
        </p>
      </form>

      {proposal && (
        <div role="region" aria-labelledby="sage-proposal" aria-busy={busy} className="on-ink sage-panel mt-7 p-5 pb-6">
          <p id="sage-proposal" className="font-bold text-sun">The Sage’s tidy-up</p>
          <h3 className="display mt-2 text-5xl">{proposal.recipe.title || 'Untitled recipe'}</h3>
          {proposal.recipe.riddle && <p className="mt-1 text-base whitespace-pre-line text-muted-foreground italic">{proposal.recipe.riddle}</p>}
          <p className="tabular mt-1 text-sm text-muted-foreground">
            {[
              proposal.recipe.servings && `serves ${proposal.recipe.servings}`,
              proposal.recipe.prepMinutes && `prep ${proposal.recipe.prepMinutes} min`,
              proposal.recipe.cookMinutes && `cook ${proposal.recipe.cookMinutes} min`,
              !proposal.recipe.prepMinutes && !proposal.recipe.cookMinutes && estimate > 0 && `about ${estimate} min, added up from the steps`,
            ].filter(Boolean).join(' · ') || (busy ? '' : 'No servings or times found')}
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <h4 className="text-sm font-bold">Ingredients</h4>
              <ul className="mt-1 space-y-0.5 text-base">{proposal.recipe.ingredients.map((l, i) => <li key={i}>• {l}</li>)}</ul>
            </div>
            <div>
              <h4 className="text-sm font-bold">Method</h4>
              <ol className="mt-1 space-y-1 text-base">{proposal.recipe.steps.map((l, i) => <li key={i}>{i + 1}. {l}</li>)}</ol>
            </div>
          </div>
          {proposal.remaining !== undefined && (
            <>
              <p className="mt-3 text-sm text-muted-foreground">The Sage can misread amounts. Check them before you save. {proposal.remaining} tidy-ups left today.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button className="h-11" onClick={onAccept}>Use this recipe</Button>
                <Button variant="ghost" className="h-11" onClick={() => setProposal(null)}>Discard</Button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function EditorSkeleton({ title }: { title: string }) {
  return (
    <>
      <PageTitle sticker="whisk">{title}</PageTitle>
      <div aria-label="Loading the editor" className="space-y-4">
        <Skeleton className="h-11" />
        <Skeleton className="h-32" />
      </div>
    </>
  );
}

function Editor({ target }: { target: EditorTarget }) {
  const user = useUser();
  const { cookbooks } = useCookbooks(user.uid);
  const ed = useRecipeEditor(target);
  const { draft, errors } = ed;
  const summaryRef = useRef<HTMLDivElement>(null);
  const [showResumed, setShowResumed] = useState(ed.resumed);
  const isNew = target.kind === 'new';
  const errorAt = (at: string) => errors.filter((e) => e.at === at || e.at.startsWith(`${at}:`));
  const ingredients = E.allEditorIngredients(draft);

  useEffect(() => {
    if (errors.length) summaryRef.current?.focus();
  }, [errors]);

  // Lets the timer chip sit above the sticky Save bar instead of covering it.
  useEffect(() => {
    document.body.dataset.actionBar = '';
    return () => void delete document.body.dataset.actionBar;
  }, []);

  const onSave = async () => {
    const saved = await ed.save();
    if (!saved) return;
    navigate(`/r/${encodeURIComponent(saved.recipeId)}`, { replace: true }); // Back must not reopen the editor
    toastCommit(saved.result, `Saved "${saved.title}"`);
  };

  const onDeleteBlock = (i: number) => {
    const before = draft;
    ed.update((d) => E.removeBlock(d, i));
    toast(`Deleted ${BLOCK_LABELS[before.blocks[i]!.type].toLowerCase()}`, {
      action: { label: 'Undo', onClick: () => ed.update(() => before) },
    });
  };

  return (
    <div className="bleed pb-20 *:max-w-[52rem] lg:pb-0 [&>header]:max-w-none">
      <PageTitle sticker="whisk" intro={target.kind === 'edit' && target.recipe.published ? 'This recipe is shared with the world. Saving updates what everyone sees.' : undefined}>{isNew ? 'Add recipe' : 'Edit recipe'}</PageTitle>

      {isNew && <ImportFromLink update={ed.update} />}
      {isNew && <AskTheSage update={ed.update} />}

      {showResumed && (
        <div role="status" className="note mb-6 p-5" data-tone="tip">
          <p>Continue your unsaved recipe{draft.title ? ` "${draft.title}"` : ''}?</p>
          <div className="mt-2 flex gap-2">
            <Button variant="outline" className="h-11" onClick={() => setShowResumed(false)}>Continue editing</Button>
            <Button variant="ghost" className="h-11" onClick={() => { ed.discard(); setShowResumed(false); }}>Discard draft</Button>
          </div>
        </div>
      )}

      {errors.length > 0 && (
        <div ref={summaryRef} tabIndex={-1} role="alert" className="note mb-6 p-5 outline-none" data-tone="alert">
          <p className="display text-3xl text-destructive">Fix these to save:</p>
          <ul className="mt-1 list-disc pl-5">
            {errors.map((e, i) => (
              <li key={i}>
                <a href={`#${e.at.startsWith('block:') ? `block-${e.at.split(':')[1]}` : `field-${e.at}`}`} className="inline-flex min-h-11 items-center underline">
                  {e.at.startsWith('block:') ? `${blockName(draft, Number(e.at.split(':')[1]))}: ` : ''}
                  {e.message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {ed.saveError && (
        <div role="alert" className="note mb-6 p-5 font-semibold" data-tone="alert">
          Couldn't save "{draft.title || 'this recipe'}". Your changes are still here.
        </div>
      )}

      <div className="space-y-6">
        <Field id="title" label="Title" errors={errorAt('title')}>
          <Input id="field-title" value={draft.title} maxLength={200} onChange={(e) => ed.update((d) => ({ ...d, title: e.target.value }))} className="h-16 font-heading text-3xl" />
        </Field>

        <Field id="riddle" label="Riddle (optional)" errors={errorAt('riddle')}>
          <Textarea
            id="field-riddle"
            value={draft.riddle ?? ''}
            maxLength={280}
            rows={2}
            placeholder="A rhyme or note for this recipe, shown on its card"
            onChange={(e) => ed.update((d) => ({ ...d, riddle: e.target.value }))}
            className="text-base italic"
          />
        </Field>

        {cookbooks.length > 1 && (
          <Field id="cookbookId" label="Cookbook" errors={errorAt('cookbookId')}>
            <select
              id="field-cookbookId"
              className="h-12 w-full rounded-lg border-[2.5px] border-input bg-card px-3 text-base font-semibold"
              value={draft.cookbookId}
              onChange={(e) => ed.update((d) => ({ ...d, cookbookId: e.target.value }))}
            >
              {cookbooks.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </Field>
        )}

        <div className="grid grid-cols-3 gap-3">
          <NumberField id="baseServings" label="Servings" value={draft.baseServings} errors={errorAt('baseServings')} onChange={(v) => ed.update((d) => ({ ...d, baseServings: v }))} />
          <NumberField id="prepMinutes" label="Prep (min)" value={draft.prepMinutes} errors={errorAt('prepMinutes')} onChange={(v) => ed.update((d) => ({ ...d, prepMinutes: v }))} />
          <NumberField id="cookMinutes" label="Cook (min)" value={draft.cookMinutes} errors={errorAt('cookMinutes')} onChange={(v) => ed.update((d) => ({ ...d, cookMinutes: v }))} />
        </div>

        <details className="sheet p-4" open={errorAt('makeAheadHours').length + errorAt('source').length > 0 || undefined}>
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold">
            <ChevronDown aria-hidden className="size-5 stroke-[3]" /> Planning details
          </summary>
          <div className="mt-3 space-y-3">
            <NumberField id="makeAheadHours" label="Make ahead (hours)" value={draft.makeAheadHours} errors={errorAt('makeAheadHours')} onChange={(v) => ed.update((d) => ({ ...d, makeAheadHours: v }))} />
            <label className="flex min-h-11 items-center gap-3">
              <Checkbox checked={draft.holdsWell} onCheckedChange={(v) => ed.update((d) => ({ ...d, holdsWell: v === true }))} />
              Holds well (fine to make ahead)
            </label>
            <Field id="source" label="Source link (optional)" errors={errorAt('source')}>
              <Input id="field-source" type="url" inputMode="url" placeholder="https://" value={draft.sourceUrl} onChange={(e) => ed.update((d) => ({ ...d, sourceUrl: e.target.value }))} className="h-11" />
            </Field>
          </div>
        </details>

        <ol className="space-y-7">
          {draft.blocks.map((b, i) => (
            <li key={b.id} id={`block-${i}`} className="sheet bg-secondary">
              <div className="on-ink flex items-center justify-between gap-2 py-1 pr-1.5 pl-4">
                <h2 className="display pt-1 text-3xl text-sun">{BLOCK_LABELS[b.type]}</h2>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-11" aria-label={`Options for ${blockName(draft, i)}`}>
                      <MoreVertical aria-hidden />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem disabled={i === 0} onSelect={() => ed.update((d) => E.moveBlock(d, i, -1))}>Move up</DropdownMenuItem>
                    <DropdownMenuItem disabled={i === draft.blocks.length - 1} onSelect={() => ed.update((d) => E.moveBlock(d, i, 1))}>Move down</DropdownMenuItem>
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger>Insert block below</DropdownMenuSubTrigger>
                      <DropdownMenuSubContent>
                        {(Object.keys(BLOCK_LABELS) as E.BlockType[]).map((t) => (
                          <DropdownMenuItem key={t} onSelect={() => ed.update((d) => E.insertBlock(d, t, i + 1))}>{BLOCK_LABELS[t]}</DropdownMenuItem>
                        ))}
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => onDeleteBlock(i)}>Delete block</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="p-4 sm:p-5"><BlockEditor draft={draft} index={i} update={ed.update} ingredients={ingredients} errors={errorAt(`block:${i}`)} /></div>
            </li>
          ))}
        </ol>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-12 px-6"><Plus aria-hidden className="stroke-[3]" /> Add block</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {(Object.keys(BLOCK_LABELS) as E.BlockType[]).map((t) => (
              <DropdownMenuItem key={t} onSelect={() => ed.update((d) => E.insertBlock(d, t))}>{BLOCK_LABELS[t]}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Sticky action bar: above the bottom nav on mobile, end of the form on desktop. */}
      <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-end gap-3 border-t-[3px] border-ink bg-background p-3 lg:static lg:mt-10 lg:border-0 lg:p-0">
        <p className="mr-auto text-sm font-semibold text-muted-foreground" aria-live="polite">{ed.dirty ? 'Draft saved on this device' : ''}</p>
        {!isNew && ed.dirty && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" className="h-11">Discard changes</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogTitle>Discard your changes to "{draft.title || 'this recipe'}"?</AlertDialogTitle>
              <AlertDialogDescription>The saved recipe stays as it was. Your unsaved edits can't be recovered.</AlertDialogDescription>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep editing</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={ed.discard}>Discard changes</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
        <Button className="h-12 px-7 text-lg" onClick={onSave} disabled={ed.saving} aria-busy={ed.saving}>
          Save recipe
        </Button>
      </div>
    </div>
  );
}

function blockName(d: E.EditorDraft, i: number): string {
  const b = d.blocks[i];
  if (!b) return 'Block';
  if (b.type === 'ingredient_group') return b.name || 'Ingredients group';
  const sameType = d.blocks.slice(0, i + 1).filter((x) => x.type === b.type).length;
  return `${BLOCK_LABELS[b.type]} ${sameType}`;
}

function Field({ id, label, errors, children }: { id: string; label: string; errors: E.FieldError[]; children: React.ReactNode }) {
  return (
    <div>
      <Label htmlFor={`field-${id}`} className="mb-1">{label}</Label>
      {children}
      {errors.map((e, i) => <p key={i} className="mt-1 text-sm text-destructive">{e.message}</p>)}
    </div>
  );
}

function NumberField(props: { id: string; label: string; value: string; errors: E.FieldError[]; onChange: (v: string) => void }) {
  return (
    <Field id={props.id} label={props.label} errors={props.errors}>
      <Input id={`field-${props.id}`} inputMode="decimal" value={props.value} onChange={(e) => props.onChange(e.target.value)} className="h-11" />
    </Field>
  );
}

type Update = (change: (d: E.EditorDraft) => E.EditorDraft) => void;

function BlockEditor({ draft, index: i, update, ingredients, errors }: { draft: E.EditorDraft; index: number; update: Update; ingredients: E.EditorIngredient[]; errors: E.FieldError[] }) {
  const b = draft.blocks[i]!;
  const blockErrors = errors.filter((e) => !e.at.includes(':ingredient:'));
  const errorList = blockErrors.map((e, k) => <p key={k} className="mt-1 text-sm text-destructive">{e.message}</p>);

  if (b.type === 'ingredient_group') {
    return (
      <div className="space-y-3">
        <div>
          <Label htmlFor={`group-${b.id}`} className="mb-1">Group name</Label>
          <Input id={`group-${b.id}`} value={b.name} maxLength={200} onChange={(e) => update((d) => E.updateBlock(d, i, { name: e.target.value }))} className="h-11" />
        </div>
        <ul className="space-y-3">
          {b.ingredients.map((ing, ii) => (
            <li key={ing.id}>
              <IngredientRow
                ingredient={ing}
                errors={errors.filter((e) => e.at === `block:${i}:ingredient:${ii}`)}
                onLine={(line) => update((d) => E.setIngredientLine(d, i, ii, line))}
                onMode={(m) => update((d) => E.setScaleMode(d, i, ii, m))}
                onTag={(t) => update((d) => E.toggleTasteTag(d, i, ii, t))}
                onRemove={() => update((d) => E.removeIngredient(d, i, ii))}
              />
            </li>
          ))}
        </ul>
        <Button variant="ghost" className="h-11" onClick={() => update((d) => E.addIngredient(d, i))}><Plus aria-hidden /> Add ingredient</Button>
        {errorList}
      </div>
    );
  }

  if (b.type === 'step') {
    const used = ingredients.filter((x) => b.ingredientIds.includes(x.id));
    return (
      <div className="space-y-3">
        <Label htmlFor={`step-${b.id}`} className="sr-only">Instruction</Label>
        <Textarea id={`step-${b.id}`} placeholder="What to do" value={b.text} maxLength={5000} onChange={(e) => update((d) => E.updateBlock(d, i, { text: e.target.value }))} />
        <div className="flex flex-wrap items-center gap-2">
          {used.map((x) => <span key={x.id} className="rounded-md border-2 border-ink bg-sun px-2.5 py-1 text-sm font-bold">{x.name || x.line}</span>)}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="h-11" disabled={!ingredients.some((x) => x.name)}>Uses…</Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="max-h-80 overflow-y-auto">
              <p className="mb-1 text-base font-bold">Ingredients this step uses</p>
              {ingredients.filter((x) => x.name).map((x) => (
                <label key={x.id} className="flex min-h-11 items-center gap-3">
                  <Checkbox checked={b.ingredientIds.includes(x.id)} onCheckedChange={() => update((d) => E.toggleStepIngredient(d, i, x.id))} />
                  {x.name}
                </label>
              ))}
            </PopoverContent>
          </Popover>
          <TimerField seconds={b.timerSeconds} onChange={(timerSeconds) => update((d) => E.updateBlock(d, i, { timerSeconds }))} />
        </div>
        {errorList}
      </div>
    );
  }

  if (b.type === 'video_clip') {
    const id = E.parseYouTubeId(b.url);
    return (
      <div className="space-y-3">
        <div>
          <Label htmlFor={`video-${b.id}`} className="mb-1">YouTube link</Label>
          <Input id={`video-${b.id}`} type="url" inputMode="url" placeholder="https://youtu.be/…" value={b.url} onChange={(e) => update((d) => E.updateBlock(d, i, { url: e.target.value }))} className="h-11" />
          {b.url.trim() && !id && <p className="mt-1 text-sm text-destructive">That isn't a YouTube video link.</p>}
        </div>
        {id && <img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="Video thumbnail" className="w-48 rounded-lg border-[2.5px] border-ink" loading="lazy" />}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor={`vs-${b.id}`} className="mb-1">Start (m:ss)</Label>
            <Input id={`vs-${b.id}`} inputMode="numeric" placeholder="0:00" value={b.start} onChange={(e) => update((d) => E.updateBlock(d, i, { start: e.target.value }))} className="h-11" />
          </div>
          <div>
            <Label htmlFor={`ve-${b.id}`} className="mb-1">End (m:ss)</Label>
            <Input id={`ve-${b.id}`} inputMode="numeric" placeholder="optional" value={b.end} onChange={(e) => update((d) => E.updateBlock(d, i, { end: e.target.value }))} className="h-11" />
          </div>
        </div>
        {errorList}
      </div>
    );
  }

  return (
    <div>
      <Label htmlFor={`text-${b.id}`} className="sr-only">{BLOCK_LABELS[b.type]}</Label>
      <Textarea id={`text-${b.id}`} placeholder={b.type === 'taste_tip' ? 'e.g. Taste before adding the last of the salt' : 'Your note'} value={b.text} maxLength={5000} onChange={(e) => update((d) => E.updateBlock(d, i, { text: e.target.value }))} />
      {errorList}
    </div>
  );
}

function TimerField({ seconds, onChange }: { seconds?: number; onChange: (s: number | undefined) => void }) {
  const [editing, setEditing] = useState(false);
  if (seconds !== undefined && !editing) {
    return (
      <span className="inline-flex items-center rounded-md border-2 border-ink bg-card pl-3 text-sm font-bold">
        Timer {E.clockText(seconds)}
        <Button variant="ghost" size="icon" className="size-11" aria-label="Remove timer" onClick={() => onChange(undefined)}><X aria-hidden /></Button>
      </span>
    );
  }
  if (!editing) return <Button variant="outline" className="h-11" onClick={() => setEditing(true)}>Add timer</Button>;
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const total = Number(f.get('m') || 0) * 60 + Number(f.get('s') || 0);
        if (Number.isInteger(total) && total > 0) onChange(total);
        setEditing(false);
      }}
    >
      <label className="sr-only" htmlFor="timer-m">Minutes</label>
      <Input id="timer-m" name="m" inputMode="numeric" placeholder="min" className="h-11 w-20" autoFocus />
      <label className="sr-only" htmlFor="timer-s">Seconds</label>
      <Input id="timer-s" name="s" inputMode="numeric" placeholder="sec" className="h-11 w-20" />
      <Button type="submit" className="h-11">Set timer</Button>
    </form>
  );
}

function IngredientRow({
  ingredient: ing,
  errors,
  onLine,
  onMode,
  onTag,
  onRemove,
}: {
  ingredient: E.EditorIngredient;
  errors: E.FieldError[];
  onLine: (line: string) => void;
  onMode: (m: ScaleMode) => void;
  onTag: (t: TasteTag) => void;
  onRemove: () => void;
}) {
  const label = ing.name || 'this ingredient';
  return (
    <div>
      <div className="flex gap-2">
        <label className="sr-only" htmlFor={`ing-${ing.id}`}>Ingredient, e.g. 1½ cups flour</label>
        <Input id={`ing-${ing.id}`} placeholder="e.g. 1½ cups flour, sifted" value={ing.line} onChange={(e) => onLine(e.target.value)} className="h-11" />
        <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label={`Remove ${label}`} onClick={onRemove}><Trash2 aria-hidden /></Button>
      </div>
      {ing.line.trim() && (
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
          {/* The parsed readout: what Sagebook understood from the line. */}
          <span className="text-muted-foreground">
            {ing.qty === null ? 'to taste' : formatAmount(ing.qty, ing.unit)} · {ing.name || '—'}
            {ing.canonicalId ? ` · ${ing.canonicalId}` : ''}
          </span>
          {ing.qty === null && /\d/.test(ing.line) && <span className="text-destructive">Couldn't read an amount — add one or leave as to taste</span>}
          <ScaleModePopover ingredient={ing} label={label} onMode={onMode} onTag={onTag} />
        </div>
      )}
      {errors.map((e, k) => <p key={k} className="mt-1 text-sm text-destructive">{e.message}</p>)}
    </div>
  );
}

/** One tap opens all 5 modes with a live 2× preview; one more applies (UI-PLAN §3). */
function ScaleModePopover({ ingredient: ing, label, onMode, onTag }: { ingredient: E.EditorIngredient; label: string; onMode: (m: ScaleMode) => void; onTag: (t: TasteTag) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-11 border-current px-3 text-sm hover:bg-sun" aria-label={`Scaling for ${label}: ${MODE_INFO[ing.scaleMode].label}. Change`}>
          {MODE_INFO[ing.scaleMode].label}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80">
        <p className="mb-1 text-base font-bold">How {label} scales</p>
        <RadioGroup
          value={ing.scaleMode}
          onValueChange={(m) => {
            onMode(m as ScaleMode);
            setOpen(false);
          }}
        >
          {(Object.keys(MODE_INFO) as ScaleMode[]).map((m) => (
            <label key={m} className="flex min-h-11 items-start gap-3 py-1">
              <RadioGroupItem value={m} />
              <span>
                <span className="font-medium">{MODE_INFO[m].label}</span>
                {ing.qty !== null && <span className="text-muted-foreground"> — 2× → {formatAmount(scaleQty({ ...ing, scaleMode: m }, 2), ing.unit)}</span>}
                <span className="block text-sm text-muted-foreground">{MODE_INFO[m].meaning}</span>
              </span>
            </label>
          ))}
        </RadioGroup>
        <fieldset className="mt-2 border-t-2 border-line pt-3">
          <legend className="text-base font-bold">Taste sliders that affect it</legend>
          {(Object.keys(TASTE_LABELS) as TasteTag[]).map((t) => (
            <label key={t} className="flex min-h-11 items-center gap-3">
              <Checkbox checked={ing.tasteTags?.includes(t) ?? false} onCheckedChange={() => onTag(t)} />
              {TASTE_LABELS[t]}
            </label>
          ))}
        </fieldset>
      </PopoverContent>
    </Popover>
  );
}
