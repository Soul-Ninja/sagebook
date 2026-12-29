// Cloudflare Pages Function: GET /api/import?url=<recipe page or YouTube link>
// Runs on Workers Free: 10 ms CPU per request (time spent waiting on fetch does not count).
// So no HTML parser: JSON-LD is found by string slicing and only those snippets are parsed.
// The app always offers manual entry when this returns ok: false (docs/ARCHITECTURE.md §5).
import type { RecipeSource } from '../../src/types/recipe';

const TIMEOUT_MS = 8_000; // whole import: redirects, headers and body
const MAX_BYTES = 2 * 1024 * 1024;
const HEADERS = { 'user-agent': 'Mozilla/5.0 (compatible; SagebookImporter/1.0)', accept: 'text/html,application/xhtml+xml' };

export interface ImportedRecipe {
  title: string;
  servings?: number;
  prepMinutes?: number;
  cookMinutes?: number;
  ingredients: string[]; // raw lines; the app runs them through engine/units + canonical
  steps: string[];
}

export interface ImportedVideo {
  youtubeId: string;
  title?: string;
  author?: string;
  thumbnailUrl: string;
  /** As the channel wrote it (≤ 5,000 characters). Absent when it couldn't be read: no key, quota used up, private video. */
  description?: string;
}

export interface ImportEnv {
  /** Google Cloud key limited to the YouTube Data API v3 (free: 10,000 videos a day). Optional. */
  YOUTUBE_API_KEY?: string;
}

export type ImportError = 'bad_url' | 'timeout' | 'too_large' | 'not_html' | 'fetch_failed' | 'no_recipe';

export type ImportResult =
  | { ok: true; source: RecipeSource; recipe?: ImportedRecipe; video?: ImportedVideo }
  | { ok: false; error: ImportError; status?: number }; // status: the site's HTTP status on fetch_failed

const STATUS: Record<ImportError, number> = {
  bad_url: 400,
  not_html: 415,
  no_recipe: 422,
  too_large: 413,
  fetch_failed: 502,
  timeout: 504,
};

export async function onRequestGet({ request, env = {} }: { request: Request; env?: ImportEnv }): Promise<Response> {
  const target = parseTarget(new URL(request.url).searchParams.get('url'));
  if (!target) return reply({ ok: false, error: 'bad_url' });
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let result: ImportResult;
  try {
    const id = youTubeId(target);
    result = id ? await importYouTube(target, id, signal, env.YOUTUBE_API_KEY) : await importPage(target, signal);
  } catch (e) {
    const timeout = e instanceof DOMException && (e.name === 'TimeoutError' || e.name === 'AbortError');
    if (!timeout) console.error(JSON.stringify({ event: 'import_error', host: target.hostname, message: String(e) }));
    result = { ok: false, error: timeout ? 'timeout' : 'fetch_failed' };
  }
  console.log(JSON.stringify({ event: 'import', host: target.hostname, outcome: result.ok ? 'ok' : result.error }));
  return reply(result);
}

function reply(r: ImportResult): Response {
  return Response.json(r, { status: r.ok ? 200 : STATUS[r.error], headers: { 'cache-control': 'no-store' } });
}

/** http(s) URL on a public hostname, or null. IP literals and local names are refused. */
export function parseTarget(raw: string | null): URL | null {
  if (!raw || raw.length > 2048) return null;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  const h = u.hostname;
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password || u.port) return null;
  if (!h.includes('.') || h.includes(':') || /^[\d.]+$/.test(h) || /\.(localhost|local|internal)$/.test(h)) return null;
  return u;
}

// ---------- YouTube ----------

/** 11-char video id for youtube.com (watch, shorts, embed, live), youtu.be and youtube-nocookie links; '' otherwise. */
export function youTubeId(u: URL): string {
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  let id = '';
  if (host === 'youtu.be') id = u.pathname.split('/')[1] ?? '';
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com')
    id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/)?.[1] ?? '';
  return /^[\w-]{11}$/.test(id) ? id : '';
}

/** Start in seconds from t= / start= / #t= ("90", "90s", "1m30s", "1h2m3s"); undefined if absent or invalid. */
export function youTubeStart(u: URL): number | undefined {
  const raw = u.searchParams.get('t') ?? u.searchParams.get('start') ?? new URLSearchParams(u.hash.slice(1)).get('t');
  const m = raw?.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  if (!m) return undefined;
  const s = Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
  return s > 0 && s <= 86_400 ? s : undefined;
}

async function importYouTube(target: URL, youtubeId: string, signal: AbortSignal, key?: string): Promise<ImportResult> {
  const startTime = youTubeStart(target);
  const url = `https://www.youtube.com/watch?v=${youtubeId}`;
  const video: ImportedVideo = { youtubeId, thumbnailUrl: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` };
  const done = (): ImportResult => ({ ok: true, source: { type: 'youtube', url, ...(startTime !== undefined && { startTime }) }, video });

  const snippet = key ? await videoSnippet(youtubeId, key, signal) : null;
  if (snippet) {
    if (typeof snippet.title === 'string') video.title = clean(snippet.title);
    if (typeof snippet.channelTitle === 'string') video.author = clean(snippet.channelTitle);
    video.description = typeof snippet.description === 'string' ? snippet.description.slice(0, 5000) : '';
    return done();
  }
  // Without a key: oEmbed, a small JSON reply with no description. The watch page is >1 MB and YouTube doesn't allow
  // reading it by program. Private or removed videos fail here, and the import still succeeds with the id, start time
  // and thumbnail.
  const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, { signal, headers: HEADERS });
  if (res.ok) {
    const meta = parseJson((await readCapped(res, 64 * 1024)).text);
    if (meta && typeof meta === 'object') {
      const { title, author_name } = meta as Record<string, unknown>;
      if (typeof title === 'string') video.title = clean(title);
      if (typeof author_name === 'string') video.author = clean(author_name);
    }
  } else await res.body?.cancel();
  return done();
}

/** Title, channel and description from YouTube's own API. Null when it says no: the caller has a plainer way. */
async function videoSnippet(id: string, key: string, signal: AbortSignal): Promise<Record<string, unknown> | null> {
  const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${id}&fields=items/snippet(title,channelTitle,description)`, {
    signal,
    headers: { 'x-goog-api-key': key }, // not in the URL, which could end up in a log
  });
  const body = parseJson((await readCapped(res, 64 * 1024)).text) as { items?: { snippet?: Record<string, unknown> }[] } | null;
  if (!res.ok) console.error(JSON.stringify({ event: 'youtube_api', status: res.status })); // 403: quota or key settings
  return (res.ok && body?.items?.[0]?.snippet) || null;
}

// ---------- recipe pages ----------

async function importPage(target: URL, signal: AbortSignal): Promise<ImportResult> {
  const res = await fetch(target, { signal, headers: HEADERS, redirect: 'follow' });
  if (!res.ok) {
    await res.body?.cancel();
    return { ok: false, error: 'fetch_failed', status: res.status };
  }
  const type = res.headers.get('content-type') ?? '';
  if (type && !/html/i.test(type)) {
    await res.body?.cancel();
    return { ok: false, error: 'not_html' };
  }
  const { text, truncated } = await readCapped(res, MAX_BYTES, type.match(/charset=["']?([\w-]+)/i)?.[1]);
  const recipe = findRecipe(text);
  if (recipe) return { ok: true, source: { type: 'url', url: res.url || target.href }, recipe };
  // JSON-LD usually sits in <head>, so a truncated page is still searched before giving up.
  return { ok: false, error: truncated ? 'too_large' : 'no_recipe' };
}

/** Streams the body as text, stopping (and cancelling the download) after `max` bytes. */
export async function readCapped(res: Response, max: number, charset = 'utf-8'): Promise<{ text: string; truncated: boolean }> {
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(charset);
  } catch {
    decoder = new TextDecoder();
  }
  const reader = res.body?.getReader();
  if (!reader) return { text: '', truncated: false };
  const parts: string[] = [];
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      parts.push(decoder.decode());
      return { text: parts.join(''), truncated: false };
    }
    if (bytes + value.byteLength > max) {
      parts.push(decoder.decode(value.subarray(0, max - bytes)));
      await reader.cancel();
      return { text: parts.join(''), truncated: true };
    }
    bytes += value.byteLength;
    parts.push(decoder.decode(value, { stream: true }));
  }
}

/** First schema.org Recipe in the page's <script type="application/ld+json"> blocks, by string slicing. */
export function findRecipe(html: string): ImportedRecipe | null {
  for (let at = html.indexOf('ld+json'); at !== -1; at = html.indexOf('ld+json', at + 7)) {
    const open = html.lastIndexOf('<script', at);
    if (open === -1 || html.lastIndexOf('>', at) > open) continue; // not inside a <script …> tag
    const start = html.indexOf('>', at);
    const end = html.indexOf('</script', start);
    if (start === -1 || end === -1) break;
    const node = findRecipeNode(parseJson(html.slice(start + 1, end)));
    const recipe = node && toRecipe(node);
    if (recipe) return recipe;
    at = end;
  }
  return null;
}

/** JSON.parse, then a lenient retry: trim to the outer {…}/[…] (CDATA, comments) and flatten raw control characters. */
export function parseJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    s = s.replace(/<!\[CDATA\[|\]\]>|<!--|-->/g, '');
    const from = s.search(/[{[]/);
    const to = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
    if (from === -1 || to < from) return null;
    try {
      return JSON.parse(s.slice(from, to + 1).replace(/[\u0000-\u001f]+/g, ' '));
    } catch {
      return null;
    }
  }
}

type Obj = Record<string, unknown>;

const isRecipeType = (t: unknown) =>
  (Array.isArray(t) ? t : [t]).some((x) => typeof x === 'string' && /(^|[/:])Recipe$/.test(x));

/** Depth-first search for an object whose @type is (or includes) Recipe: plain, arrays, @graph, mainEntity. */
export function findRecipeNode(v: unknown, depth = 0): Obj | null {
  if (depth > 6 || !v || typeof v !== 'object') return null;
  if (Array.isArray(v)) {
    for (const x of v) {
      const r = findRecipeNode(x, depth + 1);
      if (r) return r;
    }
    return null;
  }
  const o = v as Obj;
  if (isRecipeType(o['@type'])) return o;
  for (const k in o) {
    const r = findRecipeNode(o[k], depth + 1);
    if (r) return r;
  }
  return null;
}

function toRecipe(o: Obj): ImportedRecipe | null {
  const ingredients = lines(o.recipeIngredient ?? o.ingredients);
  const steps: string[] = [];
  collectSteps(o.recipeInstructions, steps, 0);
  const title = clean(text(o.name) || text(o.headline));
  if (!title && !ingredients.length) return null;
  const prep = isoMinutes(o.prepTime);
  // Only a total given: treat it as cook time so the recipe still shows how long it takes.
  const cook = isoMinutes(o.cookTime) ?? (prep === undefined ? isoMinutes(o.totalTime) : undefined);
  const servings = yieldCount(o.recipeYield);
  return {
    title,
    ingredients,
    steps,
    ...(servings !== undefined && { servings }),
    ...(prep !== undefined && { prepMinutes: prep }),
    ...(cook !== undefined && { cookMinutes: cook }),
  };
}

const text = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

function lines(v: unknown): string[] {
  const raw = Array.isArray(v) ? v.map(text) : text(v).split('\n');
  return raw.map(clean).filter(Boolean);
}

/** Flattens text, HowToStep and HowToSection (itemListElement) shapes into plain step strings. */
function collectSteps(v: unknown, out: string[], depth: number): void {
  if (depth > 4 || !v) return;
  if (typeof v === 'string') {
    for (const line of v.split(/\n|<\/p>|<br\s*\/?>/i)) {
      const s = clean(line);
      if (s) out.push(s);
    }
  } else if (Array.isArray(v)) {
    for (const x of v) collectSteps(x, out, depth + 1);
  } else if (typeof v === 'object') {
    const o = v as Obj;
    if (o.itemListElement) collectSteps(o.itemListElement, out, depth + 1);
    else {
      const s = clean(text(o.text) || text(o.name));
      if (s) out.push(s);
    }
  }
}

/** "PT1H30M" / "P0DT45M" → minutes; undefined for zero, nonsense or more than a week. */
export function isoMinutes(v: unknown): number | undefined {
  const m = text(v).trim().match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
  if (!m) return undefined;
  const min = Math.round(Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) + Number(m[4] ?? 0) / 60);
  return min > 0 && min <= 10_080 ? min : undefined;
}

/** recipeYield ("4", 4, "4-6 servings", ["4", "4 servings"]) → first number, if 1–1000. */
export function yieldCount(v: unknown): number | undefined {
  const first = Array.isArray(v) ? v[0] : v;
  const n = typeof first === 'number' ? first : Number(text(first).match(/\d+(?:\.\d+)?/)?.[0]);
  return n > 0 && n <= 1000 ? n : undefined;
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', deg: '°', hellip: '…', ndash: '–', mdash: '—',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', frac12: '½', frac14: '¼', frac34: '¾', eacute: 'é', egrave: 'è',
};

/** Drops tags, decodes common and numeric HTML entities, collapses whitespace. */
export function clean(s: string): string {
  return s
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+\d*);/gi, (m, e: string) => {
      if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? m;
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}
