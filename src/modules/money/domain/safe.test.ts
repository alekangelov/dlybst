import { describe, expect, test } from 'vitest';
import { categoryBudgets } from './budget';
import { periodFor } from './dates';
import { indexCats } from './ledger';
import { canAfford, safeToSpend, type SafeInput } from './safe';
import { cat, rec, tx } from './fixtures';
import type { Recurring, Transaction } from './types';

const cats = [cat('rent', 'needs', 80000), cat('food', 'needs', 40000), cat('fun', 'wants', 20000), cat('save', 'savings', 30000), cat('salary', 'income')];
const catIndex = indexCats(cats);
const paidRent = [rec('rent', -80000, '2027-01-01', { categoryId: 'rent' })];

function input(today: string, txs: Transaction[], recs: Recurring[], liquid: number): SafeInput {
  const period = periodFor(today, 1);
  const fixed = new Set(recs.filter((r) => r.amount < 0 && r.categoryId).map((r) => r.categoryId!));
  const rows = categoryBudgets(period, today, { cats, catIndex, budgets: new Map(), txs, startDay: 1, since: '2026-01-01', fixed });
  return { today, period, rows, txs, catIndex, recs, liquid };
}

describe('safe to spend', () => {
  const recs = [rec('rent', -80000, '2026-12-01', { categoryId: 'rent' })];

  test('budget-limited: flexible left split over days left', () => {
    // 1 Dec, rent still due today, €3000 in the bank. Flexible = food 400 + fun 200 = 600 over 31 days.
    const s = safeToSpend(input('2026-12-01', [], recs, 300000));
    expect(s.limitedBy).toBe('budget');
    expect(s.pool).toBe(60000);
    expect(s.perDay).toBe(Math.floor(60000 / 31));
    expect(s.billsLeft).toBe(80000);
    expect(s.savingsLeft).toBe(30000);
  });

  test('rent is not double counted once paid', () => {
    const txs = [tx('2026-12-01', -80000, 'rent')];
    const s = safeToSpend(input('2026-12-02', txs, [{ ...recs[0]!, nextDate: '2027-01-01' }], 220000));
    expect(s.billsLeft).toBe(0);
    expect(s.pool).toBe(60000);
  });

  test("today's spend comes out of today, not the split", () => {
    const txs = [tx('2026-12-11', -1500, 'food')];
    const s = safeToSpend(input('2026-12-11', txs, paidRent, 1_000_000));
    // 21 days left including today; morning pool = 60000
    expect(s.daysLeft).toBe(21);
    expect(s.perDay).toBe(Math.floor(60000 / 21));
    expect(s.today).toBe(s.perDay - 1500);
    expect(s.spentToday).toBe(1500);
  });

  test('cash-limited when the bank is thinner than the budget', () => {
    const s = safeToSpend(input('2026-12-01', [], recs, 130000));
    // 1300 − rent 800 − savings 300 = 200 < 600 flexible
    expect(s.limitedBy).toBe('cash');
    expect(s.pool).toBe(20000);
  });

  test('expected income before payday counts', () => {
    const s = safeToSpend(input('2026-12-01', [], [...recs, rec('pay', 100000, '2026-12-15', { categoryId: 'salary' })], 130000));
    expect(s.incomeLeft).toBe(100000);
    expect(s.pool).toBe(60000);
  });

  test('fixed-category spend is not flexible', () => {
    const txs = [tx('2026-12-05', -80000, 'rent'), tx('2026-12-05', -2000)];
    const s = safeToSpend(input('2026-12-05', txs, [{ ...recs[0]!, nextDate: '2027-01-01' }], 1_000_000));
    expect(s.flexSpent).toBe(2000); // uncategorised counts, rent doesn't
  });

  test('no budgets: cash decides', () => {
    const period = periodFor('2026-12-01');
    const s = safeToSpend({ today: '2026-12-01', period, rows: [], txs: [], catIndex, recs: [], liquid: 31000 });
    expect(s.perDay).toBe(1000);
  });
});

describe('can I afford it', () => {
  const s = safeToSpend(input('2026-12-11', [], paidRent, 1_000_000)); // perDay 2857, 21 days
  test('verdicts', () => {
    expect(canAfford(1000, s).verdict).toBe('easy');
    expect(canAfford(2500, s).verdict).toBe('today');
    expect(canAfford(20000, s).verdict).toBe('stretch');
    expect(canAfford(70000, s).verdict).toBe('no');
  });
  test('days and hours of work', () => {
    const a = canAfford(s.perDay * 3, s, 320000, 160);
    expect(a.days).toBe(3);
    expect(a.hours).toBeCloseTo((s.perDay * 3) / 2000);
    expect(a.newPerDay).toBeLessThan(s.perDay);
  });
});
