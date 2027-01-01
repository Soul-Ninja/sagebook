// Runs against the Firestore emulator: `npm run test:rules` (needs Java on PATH).
import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import type { z } from 'zod';
import { cookbookSchema, cookEventSchema, profileDraftSchema, recipeDraftSchema, userSchema } from '../src/schemas/recipe';

const TOKEN = 'tok_AAAAAAAAAAAAAAAAAAAAAAAA'; // 26 chars of [A-Za-z0-9_-]
const anon = { firebase: { sign_in_provider: 'anonymous' as const } };
const serverTime = () => firebase.firestore.FieldValue.serverTimestamp();
const past = firebase.firestore.Timestamp.fromMillis(0);

let env: RulesTestEnvironment;
const google = (uid: string) => env.authenticatedContext(uid, { email_verified: true, firebase: { sign_in_provider: 'google.com' as const } }).firestore();
const db = (uid?: string) =>
  uid ? env.authenticatedContext(uid, anon).firestore() : env.unauthenticatedContext().firestore();

const cookbook = (over: Record<string, unknown> = {}) => ({
  id: 'cb1',
  ownerId: 'alice',
  title: 'Family',
  description: '',
  visibility: 'shared',
  collaboratorIds: ['carol'],
  shareTokens: { [TOKEN]: { role: 'viewer', createdAt: past } },
  ...over,
});

const recipe = (over: Record<string, unknown> = {}) => ({
  id: 'r1',
  cookbookId: 'cb1',
  authorId: 'alice',
  title: 'Dal',
  baseServings: 4,
  prepMinutes: 10,
  cookMinutes: 30,
  makeAheadHours: 0,
  holdsWell: true,
  source: { type: 'original' },
  blocks: [],
  canonicalIds: [],
  updatedAt: serverTime(),
  ...over,
});

// Recipe updates must stamp server time; failures below must fail for their own reason.
const touch = (fields: Record<string, unknown>) => ({ ...fields, updatedAt: serverTime() });

const event = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  ownerId: 'alice',
  name: 'Diwali',
  type: 'party',
  guestCount: 20,
  menuItems: [],
  prepSchedule: [],
  ...over,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-sagebook',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const f = ctx.firestore();
    await f.doc('cookbooks/cb1').set(cookbook());
    await f.doc(`cookbooks/cb1/public/${TOKEN}`).set({ role: 'viewer', createdAt: past });
    await f.doc('cookbooks/cb2').set(cookbook({ id: 'cb2', ownerId: 'bob', collaboratorIds: [], shareTokens: {} }));
    await f.doc('cookbooks/cb3').set(cookbook({ id: 'cb3', ownerId: 'alice', collaboratorIds: [], shareTokens: {} }));
    await f.doc('cookbooks/cb4').set(cookbook({ id: 'cb4', ownerId: 'carol', collaboratorIds: [], shareTokens: {} }));
    await f.doc('recipes/r1').set(recipe());
    await f.doc('recipes/r2').set(recipe({ id: 'r2', deleted: true }));
    await f.doc('events/e1').set(event());
    await f.doc('users/alice').set({
      uid: 'alice', displayName: null, email: 'a@example.com', photoURL: null, isAnonymous: true, createdAt: past,
    });
  });
});

describe('default deny', () => {
  test('signed-out users can read nothing', async () => {
    await assertFails(db().doc('cookbooks/cb1').get());
    await assertFails(db().collection('recipes').where('authorId', '==', 'alice').get());
  });

  test('unknown collections are closed', async () => {
    await assertFails(db('alice').doc('invites/i1').set({ cookbookId: 'cb1' }));
    await assertFails(db('alice').doc('invites/i1').get());
  });
});

describe('users', () => {
  const profile = (over: Record<string, unknown> = {}) => ({
    uid: 'bob', displayName: 'Bob', email: null, photoURL: null, isAnonymous: true, createdAt: serverTime(), ...over,
  });

  test('owner creates own profile with server time', async () => {
    await assertSucceeds(db('bob').doc('users/bob').set(profile()));
  });

  test.each([
    ['for someone else', 'alice', profile({ uid: 'alice' })],
    ['claiming a non-anonymous account', 'bob', profile({ isAnonymous: false })],
    ['with a backdated createdAt', 'bob', profile({ createdAt: past })],
    ['with an extra field', 'bob', profile({ isAdmin: true })],
    ['with a 1 MB name', 'bob', profile({ displayName: 'x'.repeat(1_000_000) })],
  ])('cannot create a profile %s', async (_label, target, data) => {
    await assertFails(db('bob').doc(`users/${target}`).set(data));
  });

  test('no one else can read a profile (it holds email)', async () => {
    await assertSucceeds(db('alice').doc('users/alice').get());
    await assertFails(db('bob').doc('users/alice').get());
    await assertFails(db('alice').collection('users').get());
  });

  test('createdAt is immutable', async () => {
    await assertFails(db('alice').doc('users/alice').update({ createdAt: serverTime() }));
    await assertSucceeds(db('alice').doc('users/alice').update({ displayName: 'Alice' }));
  });
});

describe('cookbooks', () => {
  test('allowed list queries', async () => {
    await assertSucceeds(db('alice').collection('cookbooks').where('ownerId', '==', 'alice').get());
    await assertSucceeds(db('carol').collection('cookbooks').where('collaboratorIds', 'array-contains', 'carol').get());
  });

  test('unconstrained or foreign list queries are rejected', async () => {
    await assertFails(db('alice').collection('cookbooks').get());
    await assertFails(db('bob').collection('cookbooks').where('ownerId', '==', 'alice').get());
  });

  test('members can get, outsiders cannot', async () => {
    await assertSucceeds(db('carol').doc('cookbooks/cb1').get());
    await assertFails(db('bob').doc('cookbooks/cb1').get());
  });

  test('create must be owned by the caller and valid', async () => {
    const f = db('bob');
    await assertSucceeds(f.doc('cookbooks/new').set(cookbook({ id: 'new', ownerId: 'bob', collaboratorIds: [] })));
    await assertFails(f.doc('cookbooks/x1').set(cookbook({ id: 'x1', ownerId: 'alice' })));
    await assertFails(f.doc('cookbooks/x2').set(cookbook({ id: 'x2', ownerId: 'bob', extra: 1 })));
    await assertFails(f.doc('cookbooks/x3').set(cookbook({ id: 'x3', ownerId: 'bob', title: 'x'.repeat(121) })));
    await assertFails(f.doc('cookbooks/x4').set(cookbook({ id: 'x4', ownerId: 'bob', collaboratorIds: ['bob'] })));
    await assertFails(f.doc('cookbooks/x5').set(cookbook({ id: 'wrong', ownerId: 'bob' })));
  });

  test('collaborators cannot change metadata, members or ownership', async () => {
    const f = db('carol').doc('cookbooks/cb1');
    await assertFails(f.update({ title: 'Mine now' }));
    await assertFails(f.update({ collaboratorIds: ['carol', 'bob'] }));
    await assertFails(f.update({ ownerId: 'carol' }));
    await assertFails(f.delete());
  });

  test('owner can edit but not transfer ownership', async () => {
    const f = db('alice').doc('cookbooks/cb1');
    await assertSucceeds(f.update({ title: 'Family favourites' }));
    await assertFails(f.update({ ownerId: 'bob' }));
    await assertFails(f.update({ visibility: 'everyone' }));
  });
});

describe('share tokens (cookbooks/{id}/public/{token})', () => {
  test('a valid token can be read by any signed-in user', async () => {
    await assertSucceeds(db('bob').doc(`cookbooks/cb1/public/${TOKEN}`).get());
    await assertFails(db().doc(`cookbooks/cb1/public/${TOKEN}`).get());
  });

  test('unknown tokens and listing are rejected', async () => {
    await assertFails(db('bob').doc('cookbooks/cb1/public/tok_BBBBBBBBBBBBBBBBBBBBBBBB').get());
    await assertFails(db('bob').collection('cookbooks/cb1/public').get());
  });

  test('removing the key from shareTokens revokes access immediately', async () => {
    await db('alice').doc('cookbooks/cb1').update({ [`shareTokens.${TOKEN}`]: firebase.firestore.FieldValue.delete() });
    await assertFails(db('bob').doc(`cookbooks/cb1/public/${TOKEN}`).get());
  });

  test('owner issues a grant together with its shareTokens entry', async () => {
    const t = 'tok_CCCCCCCCCCCCCCCCCCCCCCCC';
    const f = db('alice');
    const batch = f.batch();
    batch.update(f.doc('cookbooks/cb1'), { [`shareTokens.${t}`]: { role: 'collaborator', createdAt: serverTime() } });
    batch.set(f.doc(`cookbooks/cb1/public/${t}`), { role: 'collaborator', createdAt: serverTime() });
    await assertSucceeds(batch.commit());
  });

  test('grants must be mirrored, owner-issued, long enough and immutable', async () => {
    const t = 'tok_DDDDDDDDDDDDDDDDDDDDDDDD';
    await assertFails(db('alice').doc(`cookbooks/cb1/public/${t}`).set({ role: 'viewer', createdAt: serverTime() }));
    await assertFails(db('carol').doc(`cookbooks/cb1/public/${TOKEN}`).delete());
    await assertFails(db('alice').doc(`cookbooks/cb1/public/${TOKEN}`).update({ role: 'collaborator' }));

    const f = db('alice');
    const batch = f.batch();
    batch.update(f.doc('cookbooks/cb1'), { 'shareTokens.short': { role: 'viewer', createdAt: serverTime() } });
    batch.set(f.doc('cookbooks/cb1/public/short'), { role: 'viewer', createdAt: serverTime() });
    await assertFails(batch.commit());
  });
});

describe('recipes', () => {
  test('allowed list queries', async () => {
    await assertSucceeds(db('alice').collection('recipes').where('authorId', '==', 'alice').get());
    await assertSucceeds(db('carol').collection('recipes').where('cookbookId', '==', 'cb1').get());
  });

  test('outsiders cannot list or get', async () => {
    await assertFails(db('bob').collection('recipes').where('cookbookId', '==', 'cb1').get());
    await assertFails(db('bob').collection('recipes').get());
    await assertFails(db('bob').doc('recipes/r1').get());
  });

  test('members create recipes as themselves in their cookbook', async () => {
    await assertSucceeds(db('carol').doc('recipes/c1').set(recipe({ id: 'c1', authorId: 'carol' })));
    await assertFails(db('carol').doc('recipes/c2').set(recipe({ id: 'c2', authorId: 'alice' })));
    await assertFails(db('bob').doc('recipes/b1').set(recipe({ id: 'b1', authorId: 'bob' })));
  });

  test.each([
    ['tombstoned at birth', { deleted: true }],
    ['in a missing cookbook', { cookbookId: 'nope' }],
    ['with a path-traversal cookbookId', { cookbookId: `cb1/public/${TOKEN}` }],
    ['with fractional minutes', { prepMinutes: 1.5 }],
    ['with zero servings', { baseServings: 0 }],
    ['with an unknown field', { ingredients: [] }],
    ['with a bad source type', { source: { type: 'ftp' } }],
    ['with a javascript: url', { source: { type: 'url', url: 'javascript:alert(1)' } }],
    ['with too many blocks', { blocks: Array.from({ length: 201 }, () => ({})) }],
    ['without updatedAt', { updatedAt: undefined }],
    ['with a client-chosen updatedAt', { updatedAt: past }],
    ['with a non-Cloudinary photo', { photoUrl: 'https://evil.example/pixel.gif' }],
  ])('cannot create a recipe %s', async (_label, over) => {
    const data: Record<string, unknown> = recipe({ id: 'x', ...over });
    if (data.updatedAt === undefined) delete data.updatedAt;
    await assertFails(db('alice').doc('recipes/x').set(data));
  });

  test('a Cloudinary photo is accepted', async () => {
    const photoUrl = 'https://res.cloudinary.com/demo/image/upload/v1/dal.jpg';
    await assertSucceeds(db('alice').doc('recipes/p1').set(recipe({ id: 'p1', photoUrl })));
  });

  test('a cookbook and its recipes can be created in one batch', async () => {
    const f = db('bob');
    const batch = f.batch();
    batch.set(f.doc('cookbooks/restored'), cookbook({ id: 'restored', ownerId: 'bob', collaboratorIds: [], shareTokens: {} }));
    batch.set(f.doc('recipes/rb'), recipe({ id: 'rb', cookbookId: 'restored', authorId: 'bob' }));
    await assertSucceeds(batch.commit());
  });

  test('members edit content but cannot re-attribute', async () => {
    const f = db('carol').doc('recipes/r1');
    await assertSucceeds(f.update(touch({ title: 'Tadka dal' })));
    await assertFails(f.update(touch({ authorId: 'carol' })));
    await assertFails(f.update(touch({ prepMinutes: 'ten' })));
    await assertFails(f.update(touch({ title: 'x'.repeat(201) })));
    await assertFails(db('bob').doc('recipes/r1').update(touch({ title: 'Hacked' })));
  });

  test('every update stamps server time', async () => {
    const f = db('alice').doc('recipes/r1');
    await assertFails(f.update({ title: 'No timestamp' }));
    await assertFails(f.update({ title: 'Backdated', updatedAt: past }));
  });

  test('only the author moves a recipe, and only into a cookbook they belong to', async () => {
    await assertFails(db('alice').doc('recipes/r1').update(touch({ cookbookId: 'cb2' }))); // bob's cookbook
    await assertFails(db('carol').doc('recipes/r1').update(touch({ cookbookId: 'cb4' }))); // carol isn't the author
    await assertSucceeds(db('alice').doc('recipes/r1').update(touch({ cookbookId: 'cb3' })));
  });

  test('soft delete: tombstone, frozen while deleted, restorable or movable, never hard-deleted', async () => {
    const f = db('alice').doc('recipes/r1');
    await assertSucceeds(f.update(touch({ deleted: true })));
    await assertFails(f.update(touch({ title: 'Edited while deleted' })));
    await assertSucceeds(db('carol').doc('recipes/r1').get());
    await assertSucceeds(f.update(touch({ cookbookId: 'cb3' })));
    await assertSucceeds(f.update(touch({ deleted: false })));
    await assertFails(google('alice').doc('recipes/r1').delete());
    await assertFails(google('alice').doc('recipes/r2').delete());
  });

  test('account merge: a guest may delete their own recipes, deleted ones too, and nobody else\'s', async () => {
    await assertFails(db('carol').doc('recipes/r1').delete()); // a member of its cookbook
    await assertFails(db('bob').doc('recipes/r1').delete());
    await assertSucceeds(db('alice').doc('recipes/r1').delete());
    await assertSucceeds(db('alice').doc('recipes/r2').delete());
  });
});

describe('profiles and posts (Phase 5)', () => {
  const PHOTO = 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg';
  const unconfirmed = (uid: string) => env.authenticatedContext(uid, { email_verified: false, firebase: { sign_in_provider: 'password' as const } }).firestore();
  type Db = ReturnType<typeof google>;
  const del = () => firebase.firestore.FieldValue.delete();
  const profile = (over: Record<string, unknown> = {}) => ({ displayName: 'Alice', createdAt: serverTime(), ...over });
  const post = (over: Record<string, unknown> = {}) => {
    const { cookbookId: _private, ...copy } = recipe();
    return { ...copy, authorName: 'Alice', publishedAt: serverTime(), hidden: false, ...over };
  };
  /** The client's publish batch, with the next daily slot (`slot: null` leaves it out). */
  const publish = async (f: Db, over: Record<string, unknown> = {}, slot: Record<string, unknown> | null = {}) => {
    const batch = f.batch();
    const last = (await f.doc('limits/alice').get().catch(() => null))?.data();
    if (slot) batch.set(f.doc('limits/alice'), { postId: 'r1', at: serverTime(), since: last?.since ?? serverTime(), count: (last?.count ?? 0) + 1, ...slot });
    batch.update(f.doc('recipes/r1'), touch({ published: true }));
    batch.set(f.doc('posts/r1'), post(over));
    return batch.commit();
  };
  const withdraw = (f: Db, patch: Record<string, unknown> = {}) => {
    const batch = f.batch();
    batch.update(f.doc('recipes/r1'), touch({ ...patch, published: del() }));
    batch.delete(f.doc('posts/r1'));
    return batch.commit();
  };
  const seedProfile = () => env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc('profiles/alice').set({ displayName: 'Alice', createdAt: past }));
  const hide = () => env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc('posts/r1').update({ hidden: true }));

  test('profiles: anyone reads one, nobody lists, only the owner writes', async () => {
    await assertSucceeds(db('alice').doc('profiles/alice').set(profile({ bio: 'Dal person', photoUrl: PHOTO })));
    await assertSucceeds(db().doc('profiles/alice').get());
    await assertFails(db('alice').collection('profiles').get());
    await assertFails(db('bob').doc('profiles/alice').update({ displayName: 'Bob' }));
    await assertFails(db('bob').doc('profiles/bob').set(profile({ email: 'b@example.com' })));
    await assertFails(db('bob').doc('profiles/bob').set(profile({ createdAt: past })));
    await assertFails(db('alice').doc('profiles/alice').update({ createdAt: serverTime() }));
    await assertSucceeds(db('alice').doc('profiles/alice').update({ displayName: 'Ali', bio: del() }));
  });

  test('publishing needs a confirmed account and a profile', async () => {
    await assertFails(publish(google('alice'))); // no profile yet
    await seedProfile();
    await assertFails(publish(db('alice') as Db)); // guest
    await assertFails(publish(unconfirmed('alice') as Db));
    await assertSucceeds(publish(google('alice')));
    await assertSucceeds(db().doc('posts/r1').get());
  });

  test.each([
    ['words the recipe does not have', { title: 'Free money' }],
    ['the private cookbook id', { cookbookId: 'cb1' }],
    ['a riddle the recipe does not have', { riddle: 'x' }],
    ["someone else's name", { authorName: 'Julia' }],
    ['a picture the profile does not have', { authorPhoto: PHOTO }],
    ['a made-up date', { publishedAt: past }],
    ['another author', { authorId: 'bob' }],
    ['hidden already set', { hidden: true }],
  ])('cannot publish with %s', async (_label, over) => {
    await seedProfile();
    await assertFails(publish(google('alice'), over));
  });

  test('the flag and the post only appear together, by the author', async () => {
    await seedProfile();
    const f = google('alice');
    await assertFails(f.doc('recipes/r1').update(touch({ published: true })));
    await assertFails(f.doc('posts/r1').set(post()));
    await assertFails(publish(google('carol')));
    await assertFails(f.doc('recipes/new').set(recipe({ id: 'new', published: true })));
  });

  test('a save updates both or neither', async () => {
    await seedProfile();
    const f = google('alice');
    await publish(f);
    await assertFails(f.doc('posts/r1').update(touch({ title: 'Only the post' })));
    const batch = f.batch();
    batch.set(f.doc('recipes/r1'), recipe({ title: 'Tadka dal', riddle: 'Hiss', published: true }));
    batch.update(f.doc('posts/r1'), touch({ title: 'Tadka dal', riddle: 'Hiss' }));
    await assertSucceeds(batch.commit());
    await assertFails(f.doc('posts/r1').update(touch({ publishedAt: serverTime() })));
  });

  test('un-publishing and deleting take the post away; half of either fails', async () => {
    await seedProfile();
    const f = google('alice');
    await publish(f);
    await assertFails(f.doc('posts/r1').delete());
    await assertFails(f.doc('recipes/r1').update(touch({ published: del() })));
    await assertFails(f.doc('recipes/r1').update(touch({ deleted: true })));
    await assertFails(withdraw(google('carol')));
    await assertSucceeds(withdraw(f));
    await publish(f);
    await assertSucceeds(withdraw(f, { deleted: true }));
    await assertFails(publish(f)); // deleted recipes can't be published
  });

  test('a rename reaches a full batch of posts, and only as the profile says', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const f = ctx.firestore();
      await f.doc('profiles/alice').set({ displayName: 'Alice', createdAt: past });
      for (let i = 0; i < 10; i++) {
        const { cookbookId: _private, ...copy } = recipe({ id: `p${i}` });
        await f.doc(`recipes/p${i}`).set(recipe({ id: `p${i}`, published: true }));
        await f.doc(`posts/p${i}`).set({ ...copy, authorName: 'Alice', publishedAt: past, hidden: false });
      }
    });
    const f = google('alice');
    await assertFails(f.doc('posts/p0').update(touch({ authorName: 'Julia' })));
    const batch = f.batch();
    batch.update(f.doc('profiles/alice'), { displayName: 'Ali' });
    for (let i = 0; i < 10; i++) batch.update(f.doc(`posts/p${i}`), touch({ authorName: 'Ali' }));
    await assertSucceeds(batch.commit());
  });

  test('hidden posts disappear for everyone but the author, who cannot unhide them', async () => {
    await seedProfile();
    const f = google('alice');
    await publish(f);
    await assertSucceeds(db().collection('posts').where('hidden', '==', false).get());
    await assertFails(db().collection('posts').get());
    // The two feed queries, exactly as useFeed() sends them.
    await assertSucceeds(db().collection('posts').where('hidden', '==', false).orderBy('publishedAt', 'desc').limit(10).get());
    await assertSucceeds(db('bob').collection('posts').where('authorId', '==', 'alice').where('hidden', '==', false).orderBy('publishedAt', 'desc').limit(10).get());
    await hide();
    await assertFails(db('bob').doc('posts/r1').get());
    await assertSucceeds(f.collection('posts').where('authorId', '==', 'alice').get());
    await assertFails(f.doc('posts/r1').update(touch({ hidden: false })));
  });

  test('likes: one per confirmed account, taken back by its owner only', async () => {
    await seedProfile();
    await publish(google('alice'));
    const mark = { createdAt: serverTime() };
    const mine = google('bob').doc('posts/r1/likes/bob');
    await assertSucceeds(mine.set(mark));
    await assertSucceeds(mine.set(mark)); // a second device
    await assertFails(google('bob').doc('posts/r1/likes/carol').set(mark));
    await assertFails(google('bob').doc('posts/r1/likes/bob2').set(mark));
    await assertFails(db('carol').doc('posts/r1/likes/carol').set(mark)); // guest
    await assertFails(unconfirmed('carol').doc('posts/r1/likes/carol').set(mark));
    await assertFails(google('carol').doc('posts/r1/likes/carol').set({ createdAt: past }));
    await assertFails(google('carol').doc('posts/r1/likes/carol').set({ ...mark, weight: 100 }));
    await assertFails(google('carol').doc('posts/none/likes/carol').set(mark));
    await assertFails(google('carol').doc('posts/r1/likes/bob').delete());
    await assertSucceeds(db().collection('posts/r1/likes').get()); // what count() needs
    await hide();
    await assertFails(google('carol').doc('posts/r1/likes/carol').set(mark));
    await assertSucceeds(mine.delete());
  });

  test('saves: guests count too, once each, for good', async () => {
    await seedProfile();
    await publish(google('alice'));
    const mark = { createdAt: serverTime() };
    await assertSucceeds(db('bob').doc('posts/r1/saves/bob').set(mark));
    await assertFails(db('bob').doc('posts/r1/saves/other').set(mark));
    await assertFails(db('bob').doc('posts/r1/saves/bob').delete());
  });

  const admin = (path: string, data: Record<string, unknown>) => env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc(path).set(data));

  test('a hidden recipe cannot come back by stopping and sharing again', async () => {
    await seedProfile();
    const f = google('alice');
    await publish(f);
    await hide();
    await admin('blocked/r1', { at: past });
    await assertSucceeds(withdraw(f));
    await assertFails(publish(f));
    await assertSucceeds(f.doc('blocked/r1').get());
    await assertFails(f.doc('blocked/r1').delete());
    await assertFails(f.doc('blocked/bob').set({ at: serverTime() }));
  });

  test('a blocked cook cannot share, and their profile is hidden from others', async () => {
    await seedProfile();
    await admin('blocked/alice', { at: past });
    await assertFails(publish(google('alice')));
    await assertFails(db('bob').doc('profiles/alice').get());
    await assertSucceeds(google('alice').doc('profiles/alice').get());
  });

  test('publishing spends one of 20 daily slots, which cannot be skipped, faked or reset early', async () => {
    await seedProfile();
    const f = google('alice');
    const now = firebase.firestore.Timestamp.now();
    const longAgo = firebase.firestore.Timestamp.fromMillis(Date.now() - 25 * 3_600_000);
    await assertFails(publish(f, {}, null));
    await assertFails(publish(f, {}, { postId: 'other' }));
    await assertFails(publish(f, {}, { count: -5 }));
    await admin('limits/alice', { postId: 'r1', at: now, since: now, count: 20 });
    await assertFails(publish(f)); // the 21st
    await assertFails(publish(f, {}, { since: serverTime(), count: 1 }));
    await assertFails(f.doc('limits/alice').delete());
    await assertFails(google('bob').doc('limits/alice').get());
    await admin('limits/alice', { postId: 'r1', at: now, since: now, count: 19 });
    await assertSucceeds(publish(f)); // the 20th
    await withdraw(f);
    await admin('limits/alice', { postId: 'r1', at: longAgo, since: longAgo, count: 20 });
    await assertSucceeds(publish(f, {}, { since: serverTime(), count: 1 })); // a new day
  });

  test('reports: one per person per visible recipe, never readable', async () => {
    await seedProfile();
    await publish(google('alice'));
    const report = (over: Record<string, unknown> = {}) => ({ postId: 'r1', reporterId: 'bob', reason: 'spam', note: '', createdAt: serverTime(), ...over });
    const mine = db('bob').doc('reports/r1_bob');
    await assertSucceeds(mine.set(report()));
    await assertSucceeds(mine.set(report({ reason: 'other', note: 'x'.repeat(500) })));
    await assertFails(mine.get());
    await assertFails(mine.delete());
    await assertFails(google('alice').collection('reports').get());
    await assertFails(db('bob').doc('reports/r1_bob2').set(report()));
    for (const over of [{ reason: 'meh' }, { note: 'x'.repeat(501) }, { reporterId: 'carol' }, { createdAt: past }, { extra: 1 }]) await assertFails(mine.set(report(over)));
    await assertFails(db('bob').doc('reports/none_bob').set(report({ postId: 'none' })));
    await assertFails(db().doc('reports/r1_bob').set(report()));
  });

  test('replies: a confirmed cook with a name, ten each, deleted by its writer or the recipe’s cook', async () => {
    await seedProfile();
    await publish(google('alice'));
    const reply = (over: Record<string, unknown> = {}) => ({ authorId: 'bob', text: 'Used jaggery.', createdAt: serverTime(), ...over });
    const at = (uid: string, id: string) => google(uid).doc(`posts/r1/replies/${id}`);
    await assertFails(at('bob', 'bob_0').set(reply())); // no cook profile yet
    await admin('profiles/bob', { displayName: 'Bob', createdAt: past });
    await assertSucceeds(at('bob', 'bob_0').set(reply()));
    await assertSucceeds(at('bob', 'bob_9').set(reply({ to: 'bob_0', text: 'x'.repeat(500) })));
    await assertFails(at('bob', 'bob_0').set(reply({ text: 'changed' }))); // never edited
    for (const id of ['bob_10', 'bob_x', 'bob', 'carol_1', 'xbob_1', 'bob_1_1']) await assertFails(at('bob', id).set(reply()));
    for (const over of [{ text: '' }, { text: 'x'.repeat(501) }, { authorId: 'carol' }, { createdAt: past }, { likes: 9 }, { to: 'a/b' }]) await assertFails(at('bob', 'bob_1').set(reply(over)));
    await assertFails(db('bob').doc('posts/r1/replies/bob_1').set(reply())); // guest
    await assertFails(unconfirmed('bob').doc('posts/r1/replies/bob_1').set(reply()));
    await assertSucceeds(db().collection('posts/r1/replies').orderBy('createdAt', 'desc').limit(100).get());
    await assertFails(at('carol', 'bob_0').delete());
    await assertSucceeds(at('bob', 'bob_0').delete());
    await assertSucceeds(at('alice', 'bob_9').delete());
    await admin('blocked/bob', { at: past });
    await assertFails(at('bob', 'bob_2').set(reply()));
    await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc('blocked/bob').delete());
    await hide();
    await assertFails(at('bob', 'bob_2').set(reply()));
  });

  test('reports can be about one reply, beside one about the recipe', async () => {
    await seedProfile();
    await publish(google('alice'));
    const report = (over: Record<string, unknown> = {}) => ({ postId: 'r1', replyId: 'bob_0', reporterId: 'carol', reason: 'spam', note: '', createdAt: serverTime(), ...over });
    await assertSucceeds(db('carol').doc('reports/r1_bob_0_carol').set(report()));
    await assertFails(db('carol').doc('reports/r1_carol').set(report()));
    await assertFails(db('carol').doc('reports/r1_bob_1_carol').set(report()));
  });

  test('a shared copy must carry its credit', async () => {
    await seedProfile();
    const forkedFrom = { recipeId: 'orig', authorId: 'zoe' };
    await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc('recipes/r1').set(recipe({ forkedFrom })));
    await assertFails(publish(google('alice')));
    await assertSucceeds(publish(google('alice'), { forkedFrom }));
  });

  test('profile limits: Zod and the rules agree', async () => {
    const x = (n: number) => 'x'.repeat(n);
    const max = { displayName: x(60), bio: x(280), photoUrl: 'https://res.cloudinary.com/' + x(2048 - 27) };
    const write = (data: Record<string, unknown>) => db('bob').doc('profiles/bob').set({ ...data, createdAt: serverTime() });
    for (const over of [{ displayName: x(61) }, { displayName: '' }, { bio: x(281) }, { photoUrl: max.photoUrl + 'x' }, { photoUrl: 'https://evil.example/a.jpg' }]) {
      const data = { ...max, ...over };
      expect(profileDraftSchema.safeParse(data).success).toBe(false);
      await assertFails(write(data));
    }
    expect(profileDraftSchema.safeParse(max).success).toBe(true);
    await assertSucceeds(write(max));
  });
});

describe('events', () => {
  test('owner-only reads and the ownerId query', async () => {
    await assertSucceeds(db('alice').collection('events').where('ownerId', '==', 'alice').get());
    await assertFails(db('bob').doc('events/e1').get());
    await assertFails(db('bob').collection('events').where('ownerId', '==', 'alice').get());
  });

  test('writes are owner-only and validated', async () => {
    await assertFails(db('bob').doc('events/e2').set(event({ id: 'e2', ownerId: 'alice' })));
    await assertFails(db('alice').doc('events/e2').set(event({ id: 'e2', guestCount: 0 })));
    await assertFails(db('alice').doc('events/e1').update({ ownerId: 'bob' }));
    await assertSucceeds(db('alice').doc('events/e1').update({ guestCount: 30 }));
    await assertSucceeds(db('alice').doc('events/e1').delete());
  });
});

// ---------------------------------------------------------------------------
// Drift guard: src/schemas/recipe.ts must mirror every limit in firestore.rules.
// The largest values Zod accepts must pass the rules; one step past any limit
// must fail both. If either side changes alone, this block fails.
// ---------------------------------------------------------------------------
describe('Zod and rules agree on limits', () => {
  const x = (n: number) => 'x'.repeat(n);
  const urlOf = (len: number) => 'https://example.com/' + x(len - 20);
  const photoOf = (len: number) => 'https://res.cloudinary.com/' + x(len - 27);

  async function agree(schema: z.ZodType, data: Record<string, unknown>, write: () => Promise<unknown>, ok: boolean) {
    expect(schema.safeParse(data).success, JSON.stringify(Object.keys(data))).toBe(ok);
    await (ok ? assertSucceeds(write()) : assertFails(write()));
  }

  // --- recipes ---
  const maxRecipe = () =>
    recipe({
      id: 'max',
      title: x(200),
      riddle: x(280),
      baseServings: 1000,
      prepMinutes: 10_080,
      cookMinutes: 10_080,
      makeAheadHours: 720,
      source: { type: 'url', url: urlOf(2048), startTime: 86_400 },
      blocks: Array.from({ length: 200 }, (_, i) => ({ type: 'note', id: `n${i}`, text: 'x' })),
      canonicalIds: Array.from({ length: 300 }, (_, i) => `c${i}`),
      scalingProfile: { heat: 100, richness: 100, aromatic: 100 },
      photoUrl: photoOf(2048),
    });
  const writeRecipe = (data: Record<string, unknown>) => () => db('alice').doc('recipes/max').set(data);
  const recipeDraft = (data: Record<string, unknown>) => {
    const { updatedAt: _serverStamped, ...draft } = data;
    return draft;
  };

  test('recipe: Zod\'s maximums pass the rules', async () => {
    const data = maxRecipe();
    await agree(recipeDraftSchema, recipeDraft(data), writeRecipe(data), true);
  });

  test.each([
    ['title', { title: x(201) }],
    ['riddle', { riddle: x(281) }],
    ['baseServings', { baseServings: 1001 }],
    ['prepMinutes', { prepMinutes: 10_081 }],
    ['cookMinutes', { cookMinutes: 10_081 }],
    ['makeAheadHours', { makeAheadHours: 721 }],
    ['source.url length', { source: { type: 'url', url: urlOf(2049) } }],
    ['source.url protocol', { source: { type: 'url', url: 'ftp://example.com/dal' } }],
    ['source.startTime', { source: { type: 'youtube', startTime: 86_401 } }],
    ['blocks', { blocks: Array.from({ length: 201 }, (_, i) => ({ type: 'note', id: `n${i}`, text: 'x' })) }],
    ['canonicalIds', { canonicalIds: Array.from({ length: 301 }, (_, i) => `c${i}`) }],
    ['scalingProfile', { scalingProfile: { heat: 101 } }],
    ['photoUrl length', { photoUrl: photoOf(2049) }],
    ['photoUrl host', { photoUrl: 'https://res.cloudinary.com.evil.io/x.jpg' }],
    ['cookbookId with /', { cookbookId: 'cb1/x' }],
  ])('recipe: %s one step over is rejected by both', async (_field, over) => {
    const data = { ...maxRecipe(), ...over };
    await agree(recipeDraftSchema, recipeDraft(data), writeRecipe(data), false);
  });

  // --- cookbooks ---
  const tokens = (n: number) =>
    Object.fromEntries(Array.from({ length: n }, (_, i) => [`tok_${String(i).padStart(22, '0')}`, { role: 'viewer', createdAt: past }]));
  const maxCookbook = () =>
    cookbook({
      id: 'maxcb',
      ownerId: 'bob',
      title: x(120),
      description: x(2000),
      collaboratorIds: Array.from({ length: 50 }, (_, i) => `u${i}`),
      shareTokens: tokens(20),
    });
  const writeCookbook = (data: Record<string, unknown>) => () => db('bob').doc('cookbooks/maxcb').set(data);

  test('cookbook: Zod\'s maximums pass the rules', async () => {
    const data = maxCookbook();
    await agree(cookbookSchema, data, writeCookbook(data), true);
  });

  test.each([
    ['title', { title: x(121) }],
    ['description', { description: x(2001) }],
    ['collaboratorIds', { collaboratorIds: Array.from({ length: 51 }, (_, i) => `u${i}`) }],
    ['shareTokens', { shareTokens: tokens(21) }],
    ['owner as collaborator', { collaboratorIds: ['bob'] }],
  ])('cookbook: %s over the limit is rejected by both', async (_field, over) => {
    const data = { ...maxCookbook(), ...over };
    await agree(cookbookSchema, data, writeCookbook(data), false);
  });

  // --- events ---
  const maxEvent = () =>
    event({
      id: 'maxev',
      name: x(200),
      guestCount: 10_000,
      menuItems: Array.from({ length: 100 }, () => ({ inspiration: { title: 'x' }, course: 'Main', servingsPerGuest: 1 })),
      prepSchedule: Array.from({ length: 500 }, () => ({ recipeId: 'r1', label: 'Prep', hoursBeforeEvent: 1 })),
    });
  const writeEvent = (data: Record<string, unknown>) => () => db('alice').doc('events/maxev').set(data);

  test('event: Zod\'s maximums pass the rules', async () => {
    const data = maxEvent();
    await agree(cookEventSchema, data, writeEvent(data), true);
  });

  test.each([
    ['name', { name: x(201) }],
    ['guestCount', { guestCount: 10_001 }],
    ['menuItems', { menuItems: Array.from({ length: 101 }, () => ({ inspiration: { title: 'x' }, course: 'Main', servingsPerGuest: 1 })) }],
    ['prepSchedule', { prepSchedule: Array.from({ length: 501 }, () => ({ recipeId: 'r1', label: 'Prep', hoursBeforeEvent: 1 })) }],
  ])('event: %s over the limit is rejected by both', async (_field, over) => {
    const data = { ...maxEvent(), ...over };
    await agree(cookEventSchema, data, writeEvent(data), false);
  });

  // --- users (createdAt is server-stamped on write, a plain timestamp for Zod) ---
  const maxUser = { uid: 'bob', displayName: x(100), email: x(254), photoURL: urlOf(2048), isAnonymous: true };
  const writeUser = (data: Record<string, unknown>) => () =>
    db('bob').doc('users/bob').set({ ...data, createdAt: serverTime() });

  test('user: Zod\'s maximums pass the rules', async () => {
    await agree(userSchema, { ...maxUser, createdAt: past }, writeUser(maxUser), true);
  });

  test.each([
    ['displayName', { displayName: x(101) }],
    ['email', { email: x(255) }],
    ['photoURL', { photoURL: urlOf(2049) }],
  ])('user: %s over the limit is rejected by both', async (_field, over) => {
    const data = { ...maxUser, ...over };
    await agree(userSchema, { ...data, createdAt: past }, writeUser(data), false);
  });
});
