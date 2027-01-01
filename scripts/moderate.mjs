// Moderation for shared recipes. Runs on your computer with a Firebase service-account key, which
// bypasses firestore.rules: keep the key out of this folder. Setup and use: docs/DEVELOPMENT.md.
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const HELP = `Usage: npm run moderate [command]

  (nothing)            List reported recipes that are still visible
  all                  List every report, hidden recipes too
  hide <recipeId>      Take a recipe out of the World; it can't be shared again
  unhide <recipeId>    Put it back
  dismiss <recipeId>   Delete a recipe's reports (nothing wrong with it)
  remove <recipeId> <replyId>   Delete one reply, and the reports on it
  block <cookId>       Hide everything a cook shared, their page and replies, and stop them sharing or replying
  unblock <cookId>     Undo that (recipes you hid one by one stay hidden)`;

/** Notes and names are typed by strangers: strip control characters so they can't drive the terminal. */
export const clean = (s) => String(s ?? '').replace(/[\p{Cc}\p{Cf}]+/gu, ' ').trim();

/** Firestore REST fields → plain values (only the types these documents use). */
export const plain = (doc) =>
  Object.fromEntries(Object.entries(doc.fields ?? {}).map(([k, v]) => [k, v.stringValue ?? v.booleanValue ?? v.timestampValue ?? null]));

const isId = (v) => /^[^/\s]{1,140}$/.test(v ?? '');

/** Reports grouped per recipe, most reported first. */
export function groupReports(reports) {
  const byPost = new Map();
  for (const r of reports) byPost.set(r.postId, [...(byPost.get(r.postId) ?? []), r]);
  return [...byPost].map(([postId, list]) => ({ postId, list })).sort((a, b) => b.list.length - a.list.length);
}

const b64 = (v) => Buffer.from(v).toString('base64url');

/** Exchanges the service-account key for a one-hour access token (OAuth 2 JWT bearer flow). */
async function accessToken(key) {
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: key.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 };
  const body = `${b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64(JSON.stringify(claims))}`;
  const signature = createSign('RSA-SHA256').update(body).sign(key.private_key, 'base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${body}.${signature}` }),
  });
  if (!res.ok) throw new Error(`Google refused the key (${res.status}). Create a new one if it was deleted.`);
  return (await res.json()).access_token;
}

async function connect() {
  const emulator = process.env.FIRESTORE_EMULATOR_HOST;
  if (emulator) return { origin: `http://${emulator}`, project: 'demo-sagebook', token: 'owner' };
  const path = process.env.SAGEBOOK_ADMIN_KEY ?? join(homedir(), '.sagebook', 'admin-key.json');
  let key;
  try {
    key = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new Error(`No admin key at ${path}. docs/DEVELOPMENT.md ("Moderating the World") says how to get one.`);
  }
  return { origin: 'https://firestore.googleapis.com', project: key.project_id, token: await accessToken(key) };
}

async function main([command = 'list', id, replyId]) {
  const known = ['list', 'all', 'hide', 'unhide', 'dismiss', 'remove', 'block', 'unblock'];
  const needsId = known.indexOf(command) >= 2;
  if (!known.includes(command) || (needsId && !isId(id)) || (command === 'remove' && !isId(replyId))) {
    console.log(HELP);
    process.exitCode = command === 'help' ? 0 : 1;
    return;
  }

  const { origin, project, token } = await connect();
  const root = `projects/${project}/databases/(default)/documents`;
  const call = async (path, body) => {
    const res = await fetch(`${origin}/v1/${path}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    if (res.status === 404 && !body) return null;
    if (!res.ok) throw new Error(`Firestore answered ${res.status}: ${clean(await res.text()).slice(0, 300)}`);
    return res.json();
  };
  const name = (collection, docId) => `${root}/${collection}/${docId}`;
  const get = (collection, docId) => call(`${root}/${collection}/${encodeURIComponent(docId)}`);
  const find = async (collection, field, value) =>
    (await call(`${root}:runQuery`, {
      structuredQuery: { from: [{ collectionId: collection }], ...(field && { where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } } }) },
    })).flatMap((r) => r.document ?? []);
  const commit = async (writes) => {
    for (let i = 0; i < writes.length; i += 400) await call(`${root}:commit`, { writes: writes.slice(i, i + 400) });
  };
  const block = (docId) => ({ update: { name: name('blocked', docId), fields: { at: { timestampValue: new Date().toISOString() } } } });
  const setHidden = (docName, hidden) => ({ update: { name: docName, fields: { hidden: { booleanValue: hidden } } }, updateMask: { fieldPaths: ['hidden'] }, currentDocument: { exists: true } });

  if (command === 'list' || command === 'all') {
    const groups = groupReports((await find('reports')).map(plain));
    let shown = 0;
    for (const { postId, list } of groups) {
      const doc = await get('posts', postId);
      const post = doc && plain(doc);
      if (command === 'list' && (!post || post.hidden)) continue;
      shown += 1;
      console.log(`\n${post ? `"${clean(post.title)}" by ${clean(post.authorName)}${post.hidden ? ' [hidden]' : ''}` : '(no longer shared)'}`);
      console.log(`  recipe ${clean(postId)}${post ? `   cook ${clean(post.authorId)}` : ''}`);
      for (const r of list) {
        console.log(`  - ${clean(r.reason)}${r.note ? `: ${clean(r.note)}` : ''}  (${clean(r.createdAt).slice(0, 10)})`);
        if (!r.replyId) continue;
        const reply = await get(`posts/${encodeURIComponent(postId)}/replies`, r.replyId);
        console.log(`      about the reply ${reply ? `"${clean(plain(reply).text)}"` : '(already gone)'}\n      reply ${clean(r.replyId)}   cook ${clean(r.replyId).slice(0, -2)}`);
      }
    }
    console.log(shown ? '\nNext: npm run moderate hide <recipe>, dismiss <recipe>, remove <recipe> <reply>, or block <cook>' : 'No open reports.');
    return;
  }

  const post = needsId && !command.endsWith('block') ? await get('posts', id) : null;
  const says = post ? `"${clean(plain(post).title)}"` : id;
  if (command === 'hide') {
    // Blocked first and together: re-sharing makes a new post, and the rules refuse that for a blocked id.
    await commit([block(id), ...(post ? [setHidden(post.name, true)] : [])]);
    console.log(post ? `Hidden: ${says}. It can't be shared again.` : `${id} isn't shared right now. It can't be shared again.`);
  } else if (command === 'unhide') {
    await commit([{ delete: name('blocked', id) }, ...(post ? [setHidden(post.name, false)] : [])]);
    console.log(`${says} can be seen and shared again.`);
  } else if (command === 'dismiss') {
    const reports = await find('reports', 'postId', id);
    await commit(reports.map((r) => ({ delete: r.name })));
    console.log(`Deleted ${reports.length} report(s) on ${says}.`);
  } else if (command === 'remove') {
    const reports = (await find('reports', 'postId', id)).filter((r) => plain(r).replyId === replyId);
    await commit([{ delete: name(`posts/${id}/replies`, replyId) }, ...reports.map((r) => ({ delete: r.name }))]);
    console.log(`Deleted the reply and ${reports.length} report(s) on it.`);
  } else {
    const posts = await find('posts', 'authorId', id);
    if (command === 'block') {
      // Ten ids per recipe are all a cook can have; deleting one that isn't there is no error.
      await commit((await find('posts')).flatMap((p) => Array.from({ length: 10 }, (_, n) => ({ delete: `${p.name}/replies/${id}_${n}` }))));
      await commit([block(id), ...posts.map((p) => setHidden(p.name, true))]);
      console.log(`Blocked cook ${id} and hid ${posts.length} recipe(s).`);
    } else {
      const free = [];
      for (const p of posts) if (!(await get('blocked', p.name.split('/').at(-1)))) free.push(p);
      await commit([{ delete: name('blocked', id) }, ...free.map((p) => setHidden(p.name, false))]);
      console.log(`Unblocked cook ${id} and put back ${free.length} recipe(s).`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
