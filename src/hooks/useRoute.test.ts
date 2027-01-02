import { describe, expect, test } from 'vitest';
import { matchRoute } from './useRoute';

describe('matchRoute', () => {
  test.each([
    ['/', 'welcome', undefined],
    ['/recipes', 'home', undefined],
    ['/deleted', 'deleted', undefined],
    ['/discover?q=dal', 'discover', undefined],
    ['/new', 'new', undefined],
    ['/new/', 'new', undefined],
    ['/r/abc123', 'recipe', 'abc123'],
    ['/r/abc123/edit', 'edit', 'abc123'],
    ['/r/abc123/share', 'share', 'abc123'],
    ['/r/a%20b', 'recipe', 'a b'],
    ['/cook', 'cook', undefined],
    ['/cook/abc123', 'cookSession', 'abc123'],
    ['/settings', 'settings', undefined],
    ['/world', 'world', undefined],
    ['/world/abc123', 'post', 'abc123'],
    ['/terms', 'terms', undefined],
    ['/welcome', 'welcome', undefined],
    ['/privacy', 'privacy', undefined],
    ['/u/uid1', 'cookProfile', 'uid1'],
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
    expect(matchRoute('/recipes?cookbook=cb1').search.get('cookbook')).toBe('cb1');
  });
});
