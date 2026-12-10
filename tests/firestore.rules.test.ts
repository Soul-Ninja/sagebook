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
import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest';

const TOKEN = 'tok_AAAAAAAAAAAAAAAAAAAAAAAA'; // 26 chars of [A-Za-z0-9_-]
const anon = { firebase: { sign_in_provider: 'anonymous' as const } };
const serverTime = () => firebase.firestore.FieldValue.serverTimestamp();
const past = firebase.firestore.Timestamp.fromMillis(0);

let env: RulesTestEnvironment;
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
    await assertFails(f.delete());
    await assertFails(db('alice').doc('recipes/r2').delete());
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
