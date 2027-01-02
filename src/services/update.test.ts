import { expect, test } from 'vitest';
import config from '../../vite.config.ts?raw';
import { mayReload } from './update';

test.each(['/', '/recipes', '/welcome', '/world', '/r/abc', '/settings', '/cook'])('a new version may replace %s', (path) => {
  expect(mayReload(path, false)).toBe(true);
  expect(mayReload(path, true)).toBe(false); // someone is writing
});
test.each(['/new', '/r/abc/edit', '/r/abc/share', '/cook/abc', '/signin'])('but never %s', (path) => expect(mayReload(path, false)).toBe(false));

test("a new version doesn't wait for every tab to be closed", () => {
  expect(config).toMatch(/registerType: 'autoUpdate'/); // 'prompt' kept returning visitors on old versions (2027-01-02)
});
