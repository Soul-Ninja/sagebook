import { describe, expect, test } from 'vitest';
import { matchRoute } from './useRoute';

describe('matchRoute', () => {
  test.each([
    ['/', 'home', undefined],
    ['/deleted', 'deleted', undefined],
    ['/new', 'new', undefined],
    ['/new/', 'new', undefined],
    ['/r/abc123', 'recipe', 'abc123'],
    ['/r/abc123/edit', 'edit', 'abc123'],
    ['/r/abc123/share', 'share', 'abc123'],
    ['/r/a%20b', 'recipe', 'a b'],
    ['/cook', 'cook', undefined],
    ['/cook/abc123', 'cookSession', 'abc123'],
    ['/settings', 'settings', undefined],
    ['/nope', 'notFound', undefined],
    ['/r/', 'notFound', undefined],
    ['/r/a/b/c', 'notFound', undefined],
    ['/r/%E0%A4', 'notFound', undefined], // malformed escape must not throw
  ])('%s → %s', (url, name, id) => {
    const route = matchRoute(url);
    expect(route.name).toBe(name);
    expect(route.id).toBe(id);
  });

  test('keeps the query string for filtered Home', () => {
    expect(matchRoute('/?cookbook=cb1').search.get('cookbook')).toBe('cb1');
  });
});
