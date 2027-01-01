import { expect, test, vi } from 'vitest';

vi.mock('@/services/firebase', () => ({ db: {} }));
vi.mock('@/services/account', () => ({ isMember: () => true }));
import { afterSeeing } from './useNewReplies';

test('looking at a recipe clears its news, keeps the others, and never forgets a later look', () => {
  const news = { since: 1, seen: { dal: 50 }, fresh: [{ id: 'dal', count: 2 }, { id: 'chai', count: 1 }] };
  expect(afterSeeing(news, 'dal', 40)).toEqual({ since: 1, seen: { dal: 50 }, fresh: [{ id: 'chai', count: 1 }] });
  expect(afterSeeing(news, 'chai', 60).seen).toEqual({ dal: 50, chai: 60 });
});
