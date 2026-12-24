import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { profileDraftSchema } from '@/schemas/recipe';
import { db } from '@/services/firebase';
import { uploadImage } from '@/services/images';
import { saveProfile } from '@/services/world';
import type { CommitResult } from '@/services/recipes';
import type { Profile } from '@/types/recipe';

type ProfileState = { status: 'loading' | 'error'; profile: null } | { status: 'ready'; profile: Profile | null };

/** A cook's public profile, live. `profile: null` when ready = they haven't made one. */
export function useProfile(uid: string): ProfileState {
  const [state, setState] = useState<ProfileState>({ status: 'loading', profile: null });
  useEffect(() => {
    setState({ status: 'loading', profile: null });
    return onSnapshot(
      doc(db, 'profiles', uid),
      { includeMetadataChanges: true },
      (d) => {
        // An empty cache answer while offline or connecting doesn't mean there is no profile.
        if (!d.exists() && d.metadata.fromCache) return;
        setState({ status: 'ready', profile: d.exists() ? (d.data({ serverTimestamps: 'estimate' }) as Profile) : null });
      },
      () => setState({ status: 'error', profile: null }),
    );
  }, [uid]);
  return state;
}

/** Form state for the cook profile. Input is kept on every failure. */
export function useProfileForm(uid: string, profile: Profile | null, suggestedName: string) {
  const [name, setName] = useState(profile?.displayName ?? suggestedName.slice(0, 60));
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [photoUrl, setPhotoUrl] = useState(profile?.photoUrl);
  const [busy, setBusy] = useState<'photo' | 'save' | null>(null);
  const [errors, setErrors] = useState<{ name?: string; bio?: string; photo?: string; form?: string }>({});

  return {
    name, setName, bio, setBio, photoUrl, setPhotoUrl, busy, errors,
    pickPhoto: async (file: File) => {
      setBusy('photo');
      setErrors({});
      try {
        setPhotoUrl(await uploadImage(file));
      } catch {
        setErrors({ photo: "Couldn't upload that picture. Try another one, or save without it." });
      } finally {
        setBusy(null);
      }
    },
    /** null = not saved; the reason is in `errors`. */
    save: async (): Promise<CommitResult | null> => {
      const checked = profileDraftSchema.safeParse({ displayName: name, bio: bio.trim() || undefined, photoUrl });
      if (!checked.success) {
        const at = (field: string) => checked.error.issues.find((i) => i.path[0] === field)?.message;
        setErrors({ name: at('displayName') && (name.trim() ? at('displayName') : 'Enter the name other cooks will see'), bio: at('bio'), photo: at('photoUrl') });
        return null;
      }
      setBusy('save');
      setErrors({});
      try {
        return await saveProfile(uid, checked.data, !profile);
      } catch {
        setErrors({ form: "Couldn't save your profile. Try again." });
        return null;
      } finally {
        setBusy(null);
      }
    },
  };
}
