import { expect, test } from 'vitest';
import { periodFor } from './dates';
import { cat, rec, tx } from './fixtures';
import { history, movers, spendByWeekday, subscriptions } from './insights';
import { indexCats } from './ledger';

const ci = indexCats([cat('food', 'needs'), cat('fun', 'wants'), cat('sal', 'income')]);

test('movers compare like-for-like days', () => {
  const txs = [tx('2026-11-03', -10000, 'food'), tx('2026-11-20', -50000, 'food'), tx('2026-12-03', -30000, 'food'), tx('2026-12-04', -2000, 'fun')];
  const m = movers(txs, ci, periodFor('2026-12-05'), '2026-12-05', 1);
  expect(m[0]).toEqual({ categoryId: 'food', now: 30000, before: 10000, delta: 20000 });
  expect(m[1]?.categoryId).toBe('fun');
});

test('subscriptions totals', () => {
  const s = subscriptions([rec('a', -1000, 'x'), rec('b', -12000, 'x', { cadence: 'yearly' }), rec('c', 500, 'x')]);
  expect(s).toMatchObject({ monthly: 2000, yearly: 24000 });
  expect(s.items.map((r) => r.id)).toEqual(['a', 'b']);
});

test('weekday averages and savings rate', () => {
  expect(spendByWeekday([tx('2026-12-07', -1400, 'food')], ci, '2026-12-08', 2)[0]).toBe(700);
  const h = history([tx('2026-12-01', 200000, 'sal'), tx('2026-12-02', -150000, 'food')], ci, periodFor('2026-12-10'), 1, 2);
  expect(h).toHaveLength(2);
  expect(h[1]).toMatchObject({ income: 200000, spend: 150000, rate: 0.25 });
  expect(h[0]?.rate).toBeUndefined();
});

test('net worth series by month end', async () => {
  const { netWorthSeries } = await import('./insights');
  const { acc } = await import('./fixtures');
  const s = netWorthSeries([acc('chk', 'checking', 1000, { openedOn: '2026-10-15' })], [tx('2026-11-03', -100)], [], '2026-12-07', 12);
  expect(s.map((p) => [p.date, p.net])).toEqual([['2026-10-31', 1000], ['2026-11-30', 900], ['2026-12-07', 900]]);
});
