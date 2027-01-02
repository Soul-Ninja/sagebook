// The built library itself (scripts/build-library.mjs): every recipe must work like one of the cook's own.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { fromRow, fullRecipe, libraryCopy, type IndexRow, type Page } from '@/lib/library';
import { recipeDraftSchema } from '@/schemas/recipe';

const read = <T>(name: string): T => JSON.parse(readFileSync(new URL(`./library/${name}.json`, import.meta.url), 'utf8')) as T;
const rows = read<IndexRow[]>('index');
const shards = Array.from({ length: 32 }, (_, i) => read<Record<string, Page>>(`recipes-${String(i).padStart(2, '0')}`));
const pageOf = (row: IndexRow) => shards[row[0] % 32]![row[0]]!;

describe('the recipe library', () => {
  test('holds over a thousand different recipes, each with its page', () => {
    expect(rows.length).toBeGreaterThan(1000);
    expect(new Set(rows.map((r) => r[0])).size).toBe(rows.length);
    expect(new Set(rows.map((r) => r[1].toLowerCase())).size).toBe(rows.length);
    expect(rows.filter((r) => !pageOf(r))).toEqual([]);
  });

  test('every one can be saved as a cook’s own recipe', () => {
    const bad = rows.flatMap((row) => {
      const copy = libraryCopy(fullRecipe(fromRow(row), pageOf(row)), 'new-id', 'uid-1', 'uid-1-default');
      const r = recipeDraftSchema.safeParse(copy);
      return r.success ? [] : [`${row[1]}: ${r.error.issues[0]!.path.join('.')} ${r.error.issues[0]!.message}`];
    });
    expect(bad).toEqual([]);
  });

  test('every one has amounts, a method and a clean text', () => {
    for (const row of rows) {
      const { groups, steps } = pageOf(row);
      const lines = groups.flatMap((g) => g.slice(1));
      expect(lines.length, row[1]).toBeGreaterThanOrEqual(3);
      expect(steps.length, row[1]).toBeGreaterThanOrEqual(2);
      expect([...lines, ...steps].filter((s) => /\[\[|\{\{|<\w|&\w+;/.test(s)), row[1]).toEqual([]);
    }
  });

  test('"no meat or fish" and "no egg" keep their word', () => {
    const MEAT = /\b(?:chicken|beef|pork|bacon|ham|lamb|mutton|turkey|duck|fish|salmon|tuna|shrimp|prawns?|anchov\w+|sausage|gelatin|lard)\b/i;
    const wrong = rows.filter((r) => r[4] & 2 && pageOf(r).groups.flatMap((g) => g.slice(1)).some((l) => MEAT.test(l)));
    expect(wrong.map((r) => r[1])).toEqual([]);
    expect(rows.filter((r) => r[4] & 4 && pageOf(r).groups.flatMap((g) => g.slice(1)).some((l) => /\beggs?\b(?!-?plant)/i.test(l))).map((r) => r[1])).toEqual([]);
  });

  test('every photo says who made it or where it is from, and its free licence', () => {
    const photos = rows.filter((r) => r[9]);
    expect(photos.length).toBeGreaterThan(200);
    for (const r of photos) expect(pageOf(r).photo?.[2], r[1]).toMatch(/^(?:CC0|CC BY|Public domain|PD)/i);
  });
});
