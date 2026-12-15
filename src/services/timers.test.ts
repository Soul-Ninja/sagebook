import { beforeEach, describe, expect, test, vi } from 'vitest';
import type * as TimersModule from './timers';

let T: typeof TimersModule;
let store: Map<string, string>;

beforeEach(async () => {
  store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  });
  vi.stubGlobal('addEventListener', vi.fn());
  vi.stubGlobal('removeEventListener', vi.fn());
  vi.resetModules(); // fresh module-level cache per test
  T = await import('./timers');
});

const NOW = 1_000_000;

describe('formatCountdown', () => {
  test.each([
    [245_000, '4:05'],
    [1_000, '0:01'],
    [400, '0:01'], // rounds up: never shows 0:00 while still running
    [3_720_000, '1:02:00'],
    [0, 'done'],
    [-30_000, 'done'],
    [-125_000, 'done 2 min ago'],
  ])('%d ms → %s', (ms, text) => {
    expect(T.formatCountdown(ms)).toBe(text);
  });
});

describe('timer store', () => {
  test('a started timer counts down from the clock and persists', () => {
    const t = T.startTimer('r1', 'Rice', 600, NOW);
    expect(T.remainingMs(t, NOW + 60_000)).toBe(540_000);
    expect(JSON.parse(store.get('sagebook.timers')!)).toEqual([t]);
  });

  test('state survives a reload (fresh module reads storage)', async () => {
    const t = T.startTimer('r1', 'Rice', 600, NOW);
    vi.resetModules();
    const reloaded = await import('./timers');
    expect(reloaded.getTimers()).toEqual([t]);
  });

  test('pause freezes the remaining time; resume continues from it', () => {
    const { id } = T.startTimer('r1', 'Dal', 300, NOW);
    T.pauseTimer(id, NOW + 100_000);
    const paused = T.getTimers()[0]!;
    expect(T.remainingMs(paused, NOW + 999_999)).toBe(200_000);
    T.resumeTimer(id, NOW + 500_000);
    expect(T.remainingMs(T.getTimers()[0]!, NOW + 500_000)).toBe(200_000);
  });

  test('pause and resume are idempotent', () => {
    const { id } = T.startTimer('r1', 'Dal', 300, NOW);
    T.resumeTimer(id, NOW + 10_000); // already running: no change
    expect(T.remainingMs(T.getTimers()[0]!, NOW)).toBe(300_000);
    T.pauseTimer(id, NOW + 100_000);
    T.pauseTimer(id, NOW + 200_000); // already paused: no change
    expect(T.getTimers()[0]!.remainingMs).toBe(200_000);
  });

  test('+1 min extends a running or paused timer; a finished one restarts from now', () => {
    const { id } = T.startTimer('r1', 'Tea', 60, NOW);
    T.extendTimer(id, 60_000, NOW);
    expect(T.remainingMs(T.getTimers()[0]!, NOW)).toBe(120_000);
    T.extendTimer(id, 60_000, NOW + 500_000); // finished 380 s ago
    expect(T.remainingMs(T.getTimers()[0]!, NOW + 500_000)).toBe(60_000);
    T.pauseTimer(id, NOW + 500_000);
    T.extendTimer(id, 60_000);
    expect(T.getTimers()[0]!.remainingMs).toBe(120_000);
  });

  test('elapsed fraction follows the full length, which grows when extended past it', () => {
    const { id } = T.startTimer('r1', 'Rice', 600, NOW);
    expect(T.elapsedFraction(T.getTimers()[0]!, NOW + 150_000)).toBe(0.25);
    expect(T.elapsedFraction(T.getTimers()[0]!, NOW + 900_000)).toBe(1);
    T.extendTimer(id, 60_000, NOW + 590_000); // 10 s left → 70 s, still under 600 s
    expect(T.getTimers()[0]!.totalMs).toBe(600_000);
    T.extendTimer(id, 600_000, NOW + 590_000); // 670 s left → the dial's full length becomes 670 s
    expect(T.getTimers()[0]!.totalMs).toBe(670_000);
    expect(T.elapsedFraction({ id: 'old', recipeId: 'r', label: 'x', endsAt: NOW + 1000, remainingMs: 0 }, NOW)).toBeNull();
  });

  test('finished, ordering and removal', () => {
    const a = T.startTimer('r1', 'Long', 900, NOW);
    const b = T.startTimer('r1', 'Short', 60, NOW);
    expect(T.byUrgency(T.getTimers(), NOW).map((t) => t.label)).toEqual(['Short', 'Long']);
    expect(T.isFinished(b, NOW + 60_000)).toBe(true);
    expect(T.isFinished(a, NOW + 60_000)).toBe(false);
    T.removeTimer(b.id);
    expect(T.getTimers().map((t) => t.id)).toEqual([a.id]);
  });

  test('a finished timer is marked notified once; extending re-arms it', () => {
    const { id } = T.startTimer('r1', 'Tea', 60, NOW);
    T.markNotified(id);
    expect(T.getTimers()[0]!.notified).toBe(true);
    T.extendTimer(id, 60_000, NOW + 120_000);
    expect(T.getTimers()[0]!.notified).toBe(false);
  });

  test('subscribers hear every change', () => {
    const listener = vi.fn();
    const unsubscribe = T.subscribe(listener);
    T.startTimer('r1', 'Rice', 60, NOW);
    unsubscribe();
    T.startTimer('r1', 'Dal', 60, NOW);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test('corrupt storage yields no timers instead of crashing', async () => {
    store.set('sagebook.timers', '{not json');
    vi.resetModules();
    expect((await import('./timers')).getTimers()).toEqual([]);
  });
});
