import { Loader2 } from 'lucide-react';
import { useRef } from 'react';
import { toastCommit } from '@/components/notify';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useUser } from '@/hooks/useAuth';
import { useOnline } from '@/hooks/useOnline';
import { useProfileForm } from '@/hooks/useProfile';
import { cn } from '@/lib/utils';
import type { Profile } from '@/types/recipe';

/** A cook's picture, or the first letter of their name. Decorative: the name is always beside it. */
export function CookAvatar({ name, photoUrl, className }: { name: string; photoUrl?: string; className?: string }) {
  if (photoUrl) return <img src={photoUrl} alt="" className={cn('size-11 shrink-0 rounded-lg border-[2.5px] border-border bg-muted object-cover', className)} />;
  return (
    <span aria-hidden className={cn('flex size-11 shrink-0 items-center justify-center rounded-lg border-[2.5px] border-border bg-sun pt-[0.08em] font-heading text-2xl leading-none text-ink', className)}>
      {[...name.trim()][0]?.toUpperCase() ?? '?'}
    </span>
  );
}

/** Name, picture and bio other cooks see. Used in Settings and before the first publish. */
export function ProfileForm({ profile, submitLabel = 'Save profile' }: { profile: Profile | null; submitLabel?: string }) {
  const user = useUser();
  const online = useOnline();
  const form = useProfileForm(user.uid, profile, user.displayName ?? '');
  const file = useRef<HTMLInputElement>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.busy) return;
    const result = await form.save();
    if (result) toastCommit(result, 'Saved your cook profile');
  };

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-xl space-y-5">
      <div>
        <div className="flex items-center gap-4">
          <CookAvatar name={form.name} photoUrl={form.photoUrl} className="size-20 -rotate-3 text-5xl" />
          <div className="flex flex-wrap gap-2">
            <input
              ref={file}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const picked = e.target.files?.[0];
                e.target.value = ''; // picking the same file again must fire change
                if (picked) void form.pickPhoto(picked);
              }}
            />
            <Button type="button" variant="outline" className="h-11" disabled={!online || form.busy !== null} aria-busy={form.busy === 'photo'} onClick={() => file.current?.click()}>
              {form.busy === 'photo' && <Loader2 aria-hidden className="size-4 animate-spin" />}
              {form.photoUrl ? 'Change picture' : 'Add a picture'}
            </Button>
            {form.photoUrl && <Button type="button" variant="ghost" className="h-11" disabled={form.busy !== null} onClick={() => form.setPhotoUrl(undefined)}>Remove picture</Button>}
          </div>
        </div>
        {form.errors.photo && <p role="alert" className="mt-2 text-sm text-destructive">{form.errors.photo}</p>}
      </div>

      <div>
        <Label htmlFor="cook-name" className="mb-1.5">Name</Label>
        <Input
          id="cook-name"
          className="h-11"
          maxLength={60}
          autoComplete="nickname"
          value={form.name}
          onChange={(e) => form.setName(e.target.value)}
          aria-invalid={form.errors.name ? true : undefined}
          aria-describedby={form.errors.name ? 'cook-name-error' : undefined}
        />
        {form.errors.name && <p id="cook-name-error" role="alert" className="mt-1 text-sm text-destructive">{form.errors.name}</p>}
      </div>

      <div>
        <Label htmlFor="cook-bio" className="mb-1.5">Short bio (optional)</Label>
        <Textarea id="cook-bio" rows={3} maxLength={280} value={form.bio} onChange={(e) => form.setBio(e.target.value)} aria-describedby="cook-bio-count" />
        <p id="cook-bio-count" className="mt-1.5 text-sm text-muted-foreground">{form.errors.bio ?? `${form.bio.length} of 280 characters`}</p>
      </div>

      <div>
        <Button type="submit" className="h-12 px-6" disabled={!online || form.busy !== null} aria-busy={form.busy === 'save'}>
          {form.busy === 'save' ? 'Saving…' : submitLabel}
        </Button>
        {!online && <p className="mt-2 text-sm text-muted-foreground">Connect to the internet to save your profile.</p>}
        {form.errors.form && <p role="alert" className="mt-2 text-sm text-destructive">{form.errors.form}</p>}
      </div>
    </form>
  );
}
