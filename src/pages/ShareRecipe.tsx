import { useState } from 'react';
import { ConfirmEmail } from '@/components/ConfirmEmail';
import { CookAvatar, ProfileForm } from '@/components/CookProfile';
import { Link } from '@/components/Link';
import { toastCommit, toastError } from '@/components/notify';
import { PageTitle } from '@/components/PageTitle';
import { ForkCredit } from '@/components/PostActions';
import { MetaLine, RecipeCover } from '@/components/RecipeCard';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { useUser } from '@/hooks/useAuth';
import { useRecipe } from '@/hooks/useCookbook';
import { useOnline } from '@/hooks/useOnline';
import { useProfile } from '@/hooks/useProfile';
import { navigate } from '@/hooks/useRoute';
import { lineOf } from '@/lib/editor';
import { fromWikibooks } from '@/lib/library';
import { adaptedFrom, SHARES_PER_DAY } from '@/lib/world';
import { Contact } from '@/pages/Legal';
import { RecipeBlocks } from '@/pages/RecipeDetail';
import { publishRecipe } from '@/services/world';
import type { Profile, Recipe } from '@/types/recipe';

/** /r/:id/share: the cook sees exactly what strangers will see, then publishes it (PROJECT.md 5A). */
export default function ShareRecipe({ recipeId }: { recipeId: string }) {
  const user = useUser();
  const online = useOnline();
  const { recipe, status } = useRecipe(recipeId);
  const { profile, status: profileStatus } = useProfile(user.uid);
  // Publishing marks the recipe shared on this device before the server agrees; keep the preview (and its
  // error message) on screen until it has answered.
  const [busy, setBusy] = useState(false);
  const back = `/r/${encodeURIComponent(recipeId)}`;
  const backLink = <Link href={back} className="mt-3 inline-flex min-h-11 items-center font-bold underline underline-offset-4">Back to the recipe</Link>;

  if (status === 'missing' || (recipe && (recipe.deleted || recipe.authorId !== user.uid))) {
    return (
      <>
        <PageTitle sticker="core">Recipe not found</PageTitle>
        <Button asChild className="h-12 justify-self-start px-6"><Link href="/recipes">Go to your recipes</Link></Button>
      </>
    );
  }
  return (
    <>
      <PageTitle sticker="pan">Share with the world</PageTitle>
      {user.isAnonymous ? (
        <>
          <p className="max-w-xl">Sharing needs an account, so your recipe stays yours if you change devices. Your guest recipes come with you.</p>
          <Button asChild className="mt-5 h-12 justify-self-start px-6"><Link href={`/signin?next=${encodeURIComponent(`${back}/share`)}`}>Sign in or create an account</Link></Button>
          <div>{backLink}</div>
        </>
      ) : !user.emailVerified ? (
        <>
          <p className="max-w-xl">One step before you can share.</p>
          <ConfirmEmail />
          <div>{backLink}</div>
        </>
      ) : recipe?.published && !busy ? (
        <>
          <p>"{recipe.title}" is shared. Changes you save show up for everyone.</p>
          {backLink}
        </>
      ) : profileStatus === 'error' ? (
        <>
          <p role="alert">Couldn't load your cook profile. Check your connection and reload the page.</p>
          {backLink}
        </>
      ) : !online && profileStatus === 'loading' ? (
        <>
          <p>Connect to the internet to share this recipe.</p>
          {backLink}
        </>
      ) : !recipe || profileStatus === 'loading' ? (
        <div aria-label="Loading" className="space-y-3"><Skeleton className="h-6 w-2/3" /><Skeleton className="h-64" /></div>
      ) : !profile ? (
        <section aria-labelledby="profile-heading">
          <h2 id="profile-heading" className="display text-5xl">First, your cook profile</h2>
          <p className="mt-3 mb-7 max-w-xl text-lg">This is the name on your recipes. Anyone can see it. Your email stays private.</p>
          <ProfileForm profile={null} submitLabel="Save and preview" />
        </section>
      ) : (
        <Preview recipe={recipe} profile={profile} back={back} busy={busy} setBusy={setBusy} />
      )}
    </>
  );
}

function Preview({ recipe, profile, back, busy, setBusy }: { recipe: Recipe; profile: Profile; back: string; busy: boolean; setBusy: (busy: boolean) => void }) {
  const online = useOnline();
  const [own, setOwn] = useState(false);
  const [asked, setAsked] = useState(false);
  const [refused, setRefused] = useState<'limit' | 'blocked' | null>(null);
  const origin = adaptedFrom(recipe.source);
  const groups = recipe.blocks.filter((b) => b.type === 'ingredient_group').length;
  const needsConfirm = origin !== null || recipe.forkedFrom !== undefined || recipe.source.type !== 'original';

  const onPublish = async () => {
    setAsked(true);
    if (busy || (needsConfirm && !own)) return;
    setBusy(true);
    setRefused(null);
    try {
      const result = await publishRecipe(recipe, profile);
      if (result === 'limit' || result === 'blocked') {
        setRefused(result);
        setBusy(false);
        return;
      }
      navigate(back);
      toastCommit(result, `Shared "${recipe.title}" with the world`);
    } catch {
      toastError(`Couldn't share "${recipe.title}". Try again.`);
      setBusy(false);
    }
  };

  return (
    <>
      <p className="mb-7 max-w-2xl text-lg">Below is everything other people will see, including your notes and tips. Your cookbooks, other recipes and email stay private.</p>

      <article aria-label="Preview of the shared recipe" className="sheet sheet-lift p-4 sm:p-9">
        <div className="mb-6 flex items-center gap-3 text-lg">
          <CookAvatar name={profile.displayName} photoUrl={profile.photoUrl} />
          <div className="min-w-0">
            <p className="font-bold wrap-anywhere">{profile.displayName}</p>
            {profile.bio && <p className="text-sm text-muted-foreground wrap-anywhere">{profile.bio}</p>}
          </div>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 sm:items-center sm:gap-9">
          <RecipeCover recipe={recipe} heading="h2" />
          <div className="min-w-0">
            {recipe.photoUrl && <h2 className="display mb-3 text-5xl wrap-anywhere">{recipe.title}</h2>}
            {recipe.riddle && <p className="mb-4 text-lg whitespace-pre-line italic">{recipe.riddle}</p>}
            <MetaLine recipe={recipe} />
            {recipe.forkedFrom && <ForkCredit from={recipe.forkedFrom} className="mt-2" />}
            {origin && <p className="mt-2 text-sm">Adapted from <a href={origin.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 wrap-anywhere">{origin.site}</a></p>}
          </div>
        </div>
        <h3 className="display mt-10 mb-3 text-4xl">Ingredients</h3>
        {recipe.blocks.map((b) => b.type === 'ingredient_group' && (
          <div key={b.id} className="mb-4">
            {groups > 1 && <h4 className="font-bold">{b.name}</h4>}
            <ul>{b.ingredients.map((i) => <li key={i.id} className="border-b-2 border-line py-2 wrap-anywhere last:border-b-0">{lineOf(i)}</li>)}</ul>
          </div>
        ))}
        <h3 className="display mt-10 mb-5 text-4xl">Method</h3>
        <div className="space-y-6"><RecipeBlocks recipe={recipe} /></div>
      </article>

      <div className="mt-10">
        {needsConfirm && (
          <div className="mb-4">
            <label className="flex min-h-11 max-w-2xl cursor-pointer items-start gap-3 py-2">
              <Checkbox className="mt-0.5" checked={own} onCheckedChange={(v) => setOwn(v === true)} aria-invalid={asked && !own ? true : undefined} aria-describedby={asked && !own ? 'own-error' : undefined} />
              <span>{fromWikibooks(recipe) ? 'I have made this recipe my own. The credit to the Wikibooks Cookbook and its free licence, CC BY-SA 4.0, stay on it.' : `This is my own version, written in my own words. The credit to ${origin?.site ?? 'the original recipe'} stays on it.`}</span>
            </label>
            {asked && !own && <p id="own-error" role="alert" className="text-sm text-destructive">Confirm this is your own version before sharing it.</p>}
          </div>
        )}
        <p className="mb-4 max-w-2xl text-sm text-muted-foreground">Sharing follows the <Link href="/terms" className="underline">Terms of Use</Link> and <Link href="/privacy" className="underline">Privacy page</Link>. Other cooks can save and change their own copies, with a credit to you.</p>
        {refused && (
          <p role="alert" className="mb-4 max-w-2xl text-destructive">
            {refused === 'limit' ? `You've shared ${SHARES_PER_DAY} recipes in the last day. Try again tomorrow.` : <>A moderator has stopped this recipe, or your account, from sharing. If you think that's a mistake, write to <Contact />.</>}
          </p>
        )}
        <div className="flex flex-wrap gap-4">
          <Button className="h-14 px-8 text-lg" disabled={!online || busy} aria-busy={busy} onClick={onPublish}>{busy ? 'Sharing…' : 'Share with the world'}</Button>
          <Button asChild variant="outline" className="h-14 px-6 text-lg"><Link href={back}>Keep it private</Link></Button>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{online ? 'You can stop sharing at any time from the recipe\'s menu.' : 'Connect to the internet to share this recipe.'}</p>
      </div>
    </>
  );
}
