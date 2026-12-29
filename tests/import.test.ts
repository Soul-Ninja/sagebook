// Importer Pages Function (functions/api/import.ts). Lives in tests/ because every file under
// functions/ becomes a route on Cloudflare Pages.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clean,
  findRecipe,
  isoMinutes,
  onRequestGet,
  parseJson,
  parseTarget,
  readCapped,
  yieldCount,
  youTubeId,
  youTubeStart,
  type ImportResult,
} from '../functions/api/import';

const ld = (json: unknown, attrs = 'type="application/ld+json"') =>
  `<script ${attrs}>${typeof json === 'string' ? json : JSON.stringify(json)}</script>`;
const page = (...scripts: string[]) => `<!doctype html><html><head><title>x</title>${scripts.join('')}</head><body>hi</body></html>`;

const DAL = {
  '@context': 'https://schema.org',
  '@type': 'Recipe',
  name: 'Tadka dal &amp; rice',
  recipeYield: ['4', '4 servings'],
  prepTime: 'PT10M',
  cookTime: 'PT1H5M',
  recipeIngredient: ['1 cup toor dal', '1&frac12; tsp salt', '  '],
  recipeInstructions: [
    { '@type': 'HowToSection', name: 'Dal', itemListElement: [{ '@type': 'HowToStep', text: '<p>Rinse the dal.</p>' }] },
    { '@type': 'HowToStep', name: 'Temper', text: 'Fry jeera in ghee.' },
  ],
};

describe('parseTarget', () => {
  it('accepts public http(s) URLs', () => {
    expect(parseTarget('https://example.com/dal')?.href).toBe('https://example.com/dal');
    expect(parseTarget(' http://cooking.example.org/r?id=1 ')).not.toBeNull();
  });
  it.each([null, '', 'not a url', 'ftp://example.com/x', 'javascript:alert(1)', 'http://localhost/x', 'http://127.0.0.1/x',
    'http://[::1]/x', 'http://intranet/x', 'http://printer.local/x', 'https://u:p@example.com/', 'https://example.com:8443/'])(
    'refuses %s',
    (raw) => expect(parseTarget(raw)).toBeNull(),
  );
});

describe('YouTube links', () => {
  const id = 'dQw4w9WgXcQ';
  it.each([
    `https://www.youtube.com/watch?v=${id}&t=90`,
    `https://m.youtube.com/watch?v=${id}`,
    `https://youtu.be/${id}?t=1m30s`,
    `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/embed/${id}?start=5`,
    `https://www.youtube-nocookie.com/embed/${id}`,
    `https://www.youtube.com/live/${id}`,
  ])('finds the id in %s', (url) => expect(youTubeId(new URL(url))).toBe(id));

  it('ignores other hosts and bad ids', () => {
    expect(youTubeId(new URL(`https://example.com/watch?v=${id}`))).toBe('');
    expect(youTubeId(new URL('https://www.youtube.com/watch?v=short'))).toBe('');
    expect(youTubeId(new URL('https://www.youtube.com/@channel'))).toBe('');
  });

  it.each([
    ['?t=90', 90],
    ['?t=90s', 90],
    ['?t=1m30s', 90],
    ['?t=1h2m3s', 3723],
    ['?start=45', 45],
    ['#t=2m', 120],
    ['', undefined],
    ['?t=0', undefined],
    ['?t=abc', undefined],
    ['?t=100000', undefined],
  ])('start time %s → %s', (suffix, expected) => expect(youTubeStart(new URL(`https://youtu.be/${id}${suffix}`))).toBe(expected));
});

describe('findRecipe', () => {
  it('reads a plain Recipe and maps its fields', () => {
    expect(findRecipe(page(ld(DAL)))).toEqual({
      title: 'Tadka dal & rice',
      servings: 4,
      prepMinutes: 10,
      cookMinutes: 65,
      ingredients: ['1 cup toor dal', '1½ tsp salt'],
      steps: ['Rinse the dal.', 'Fry jeera in ghee.'],
    });
  });

  it('finds the Recipe inside a Yoast-style @graph, after other ld+json blocks', () => {
    const html = page(
      ld({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Blog' }),
      ld({ '@graph': [{ '@type': 'WebPage' }, { '@type': 'Article', mainEntity: { ...DAL, '@type': ['Recipe', 'NewsArticle'] } }] }, "type='application/ld+json' class=\"yoast\""),
    );
    expect(findRecipe(html)?.title).toBe('Tadka dal & rice');
  });

  it('accepts full schema.org type IRIs and string instructions', () => {
    const r = findRecipe(page(ld({ '@type': 'http://schema.org/Recipe', name: 'Chai', recipeIngredient: ['2 cups milk'], recipeInstructions: 'Boil milk.\nAdd tea.' })));
    expect(r?.steps).toEqual(['Boil milk.', 'Add tea.']);
  });

  it('survives CDATA wrappers and raw newlines inside strings', () => {
    const body = `/*<![CDATA[*/{"@type":"Recipe","name":"Poha","recipeIngredient":["1 cup poha"],"description":"line one\nline two"}/*]]>*/`;
    expect(findRecipe(page(ld(body)))?.title).toBe('Poha');
  });

  it('skips broken blocks and keeps looking', () => {
    expect(findRecipe(page(ld('{ not json'), ld(DAL)))?.title).toBe('Tadka dal & rice');
  });

  it('ignores "ld+json" outside a script tag', () => {
    expect(findRecipe(`<p>We love application/ld+json</p><script>{"@type":"Recipe","name":"x","recipeIngredient":["a"]}</script>`)).toBeNull();
  });

  it('returns null when no Recipe is present or it is empty', () => {
    expect(findRecipe(page(ld({ '@type': 'Article', name: 'News' })))).toBeNull();
    expect(findRecipe(page(ld({ '@type': 'Recipe' })))).toBeNull();
    expect(findRecipe('<html></html>')).toBeNull();
  });

  it('uses totalTime as cook time only when prep and cook are missing', () => {
    expect(findRecipe(page(ld({ '@type': 'Recipe', name: 'A', totalTime: 'PT40M' }))))?.toMatchObject({ cookMinutes: 40 });
    const r = findRecipe(page(ld({ '@type': 'Recipe', name: 'B', prepTime: 'PT5M', totalTime: 'PT40M' })));
    expect(r?.cookMinutes).toBeUndefined();
  });
});

describe('small parsers', () => {
  it.each([
    ['PT1H30M', 90],
    ['P0DT45M', 45],
    ['PT90S', 2],
    ['P1D', 1440],
    ['PT0M', undefined],
    ['P8D', undefined],
    ['45 minutes', undefined],
    [undefined, undefined],
  ])('isoMinutes(%s) → %s', (v, expected) => expect(isoMinutes(v)).toBe(expected));

  it.each([
    [4, 4],
    ['6', 6],
    ['4-6 servings', 4],
    [['8', '8 pieces'], 8],
    ['Makes a dozen', undefined],
    [0, undefined],
    [5000, undefined],
  ])('yieldCount(%j) → %s', (v, expected) => expect(yieldCount(v)).toBe(expected));

  it('clean() strips tags and decodes entities', () => {
    expect(clean('<b>Mom&#39;s</b>  &quot;best&quot; &#x2014; 180&deg;C &unknown;')).toBe('Mom\'s "best" — 180°C &unknown;');
  });

  it('parseJson returns null for hopeless input', () => {
    expect(parseJson('nothing here')).toBeNull();
  });
});

const streamOf = (chunks: string[]) => {
  const enc = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    pull(c) {
      const next = chunks.shift();
      if (next === undefined) c.close();
      else c.enqueue(enc.encode(next));
    },
  });
};

describe('readCapped', () => {
  it('reads the whole body under the cap', async () => {
    expect(await readCapped(new Response(streamOf(['ab', 'cd'])), 10)).toEqual({ text: 'abcd', truncated: false });
  });
  it('stops at the cap and cancels the rest', async () => {
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        pulled++;
        c.enqueue(new Uint8Array(1000).fill(97));
      },
    });
    const r = await readCapped(new Response(body), 2500);
    expect(r).toEqual({ text: 'a'.repeat(2500), truncated: true });
    expect(pulled).toBeLessThan(6);
  });
  it('decodes the declared charset', async () => {
    const latin1 = new Response(new Uint8Array([0x63, 0x61, 0x66, 0xe9]));
    expect((await readCapped(latin1, 100, 'iso-8859-1')).text).toBe('café');
  });
});

describe('onRequestGet', () => {
  afterEach(() => vi.unstubAllGlobals());
  const call = async (url: string) => {
    const res = await onRequestGet({ request: new Request(`https://sagebook.example/api/import?url=${encodeURIComponent(url)}`) });
    return { status: res.status, body: (await res.json()) as ImportResult, cache: res.headers.get('cache-control') };
  };
  const html = (body: string, init: ResponseInit = {}) => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' }, ...init });

  it('imports a recipe page', async () => {
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => html(page(ld(DAL))));
    vi.stubGlobal('fetch', fetchMock);
    const r = await call('https://example.com/dal');
    expect(r.status).toBe(200);
    expect(r.cache).toBe('no-store');
    expect(r.body).toMatchObject({ ok: true, source: { type: 'url', url: 'https://example.com/dal' }, recipe: { title: 'Tadka dal & rice' } });
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ redirect: 'follow' });
  });

  it('refuses a bad URL without fetching', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await call('http://localhost/x')).toMatchObject({ status: 400, body: { ok: false, error: 'bad_url' } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports pages without a recipe, non-HTML and site errors', async () => {
    vi.stubGlobal('fetch', async () => html(page()));
    expect(await call('https://example.com/a')).toMatchObject({ status: 422, body: { error: 'no_recipe' } });
    vi.stubGlobal('fetch', async () => new Response('%PDF', { headers: { 'content-type': 'application/pdf' } }));
    expect(await call('https://example.com/a.pdf')).toMatchObject({ status: 415, body: { error: 'not_html' } });
    vi.stubGlobal('fetch', async () => html('blocked', { status: 403 }));
    expect(await call('https://example.com/a')).toMatchObject({ status: 502, body: { error: 'fetch_failed', status: 403 } });
  });

  it('still finds JSON-LD in the head of a page over 2 MB, and says too_large when there is none', async () => {
    const big = (head: string) => html(page(head).replace('hi', 'x'.repeat(3 * 1024 * 1024)));
    vi.stubGlobal('fetch', async () => big(ld(DAL)));
    expect((await call('https://example.com/big')).body).toMatchObject({ ok: true });
    vi.stubGlobal('fetch', async () => big(''));
    expect(await call('https://example.com/big')).toMatchObject({ status: 413, body: { error: 'too_large' } });
  });

  it('maps a timeout and a network failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', async () => {
      throw new DOMException('timed out', 'TimeoutError');
    });
    expect(await call('https://example.com/slow')).toMatchObject({ status: 504, body: { error: 'timeout' } });
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('network');
    });
    expect(await call('https://example.com/down')).toMatchObject({ status: 502, body: { error: 'fetch_failed' } });
  });

  it('passes an 8 s deadline signal to fetch', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    vi.stubGlobal('fetch', async () => html(page(ld(DAL))));
    await call('https://example.com/dal');
    expect(timeout).toHaveBeenCalledWith(8000);
    timeout.mockRestore();
  });

  it('imports YouTube metadata and start time via oEmbed', async () => {
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => Response.json({ title: 'Dal &amp; rice', author_name: 'Chef' }));
    vi.stubGlobal('fetch', fetchMock);
    const r = await call('https://youtu.be/dQw4w9WgXcQ?t=1m5s');
    expect(r.body).toEqual({
      ok: true,
      source: { type: 'youtube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', startTime: 65 },
      video: { youtubeId: 'dQw4w9WgXcQ', title: 'Dal & rice', author: 'Chef', thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg' },
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('https://www.youtube.com/oembed?format=json&url=');
  });

  it('keeps the YouTube import when oEmbed refuses (private video)', async () => {
    vi.stubGlobal('fetch', async () => new Response('Unauthorized', { status: 401 }));
    const r = await call('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(r.body).toMatchObject({ ok: true, video: { youtubeId: 'dQw4w9WgXcQ' } });
    expect(r.body.ok && r.body.video?.title).toBeUndefined();
  });

  const withKey = async (fetchMock: typeof fetch) => {
    vi.stubGlobal('fetch', fetchMock);
    const res = await onRequestGet({ request: new Request('https://x/api/import?url=' + encodeURIComponent('https://youtu.be/dQw4w9WgXcQ')), env: { YOUTUBE_API_KEY: 'k' } });
    return (await res.json()) as ImportResult & { ok: true };
  };

  it('with a key, reads the description in one call and keeps the key out of the address', async () => {
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => Response.json({ items: [{ snippet: { title: 'Dal', channelTitle: 'Chef', description: '1 cup dal\n1 tsp salt' } }] }));
    const r = await withKey(fetchMock);
    expect(r.video).toMatchObject({ title: 'Dal', author: 'Chef', description: '1 cup dal\n1 tsp salt' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]![0])).not.toContain('key');
    expect(fetchMock.mock.calls[0]![1]?.headers).toMatchObject({ 'x-goog-api-key': 'k' });
  });

  it.each([
    ['the quota is used up', () => Response.json({ error: {} }, { status: 403 })],
    ['the video is private', () => Response.json({ items: [] })],
  ])('when %s, falls back to the title only', async (_name, api) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await withKey(async (url) => (String(url).includes('googleapis') ? api() : Response.json({ title: 'Dal', author_name: 'Chef' })));
    expect(r.video).toMatchObject({ title: 'Dal', author: 'Chef' });
    expect(r.video).not.toHaveProperty('description');
  });
});
