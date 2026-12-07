import { describe, expect, test } from 'vitest';
import { categoryBudgets, carryInto, fixedCategoryIds, split503020, type BudgetCtx } from './budget';
import { periodFor } from './dates';
import { indexCats } from './ledger';
import { cat, rec, tx } from './fixtures';
import type { Budget, Category, Transaction } from './types';

const mk = (cats: Category[], txs: Transaction[], extra: Partial<BudgetCtx> = {}): BudgetCtx => ({
  cats, catIndex: indexCats(cats), budgets: new Map<string, Budget>(), txs, startDay: 1, since: '2026-01-01', fixed: new Set(), ...extra,
});

describe('pace', () => {
  const p = periodFor('2026-12-10', 1); // 31 days, day 10 → elapsed 10/31
  test('on track', () => {
    const [r] = categoryBudgets(p, '2026-12-10', mk([cat('food', 'needs', 31000)], [tx('2026-12-05', -9000, 'food')]));
    expect(r).toMatchObject({ spent: 9000, available: 31000, expected: 10000, status: 'ok', projected: 27900 });
  });
  test('tight when ahead of pace', () => {
    const [r] = categoryBudgets(p, '2026-12-10', mk([cat('food', 'needs', 31000)], [tx('2026-12-05', -20000, 'food')]));
    expect(r?.status).toBe('tight');
    expect(r?.projected).toBe(62000);
  });
  test('over', () => {
    const [r] = categoryBudgets(p, '2026-12-10', mk([cat('fun', 'wants', 5000)], [tx('2026-12-05', -6000, 'fun')]));
    expect(r?.status).toBe('over');
  });
  test('fixed categories ignore pace', () => {
    const cats = [cat('rent', 'needs', 80000)];
    const [r] = categoryBudgets(p, '2026-12-02', mk(cats, [tx('2026-12-01', -80000, 'rent')], { fixed: new Set(['rent']) }));
    expect(r).toMatchObject({ status: 'ok', fixed: true, projected: 80000 });
  });
  test('refund reduces spend, transfers never count', () => {
    const [r] = categoryBudgets(p, '2026-12-10', mk([cat('food', 'needs', 31000)], [
      tx('2026-12-05', -5000, 'food'), tx('2026-12-06', 1000, 'food'), tx('2026-12-06', -7000, 'food', { transferId: 'x' }),
    ]));
    expect(r?.spent).toBe(4000);
  });
  test('per-period override beats the default', () => {
    const budgets = new Map([['2026-12-01:food', { id: '2026-12-01:food', period: '2026-12-01', categoryId: 'food', limit: 50000 }]]);
    const [r] = categoryBudgets(p, '2026-12-10', mk([cat('food', 'needs', 31000)], [], { budgets }));
    expect(r?.limit).toBe(50000);
  });
});

describe('rollover', () => {
  test('carries unused and overspent amounts since the start', () => {
    const c = cat('fun', 'wants', 10000, { rollover: true });
    const ctx = mk([c], [tx('2026-10-10', -4000, 'fun'), tx('2026-11-10', -13000, 'fun')], { since: '2026-10-05' });
    // Oct: +6000, Nov: −3000 → +3000 into Dec
    expect(carryInto(c, periodFor('2026-12-10'), ctx)).toBe(3000);
    const [r] = categoryBudgets(periodFor('2026-12-10'), '2026-12-10', ctx);
    expect(r?.available).toBe(13000);
  });
  test('no rollover, no carry', () => {
    const c = cat('fun', 'wants', 10000);
    expect(carryInto(c, periodFor('2026-12-10'), mk([c], [], { since: '2026-10-01' }))).toBe(0);
  });
});

test('fixed categories come from active bills', () => {
  expect([...fixedCategoryIds([rec('r', -80000, '2026-12-01', { categoryId: 'rent' }), rec('s', 200000, '2026-12-25', { categoryId: 'salary' }), rec('o', -1000, '2026-12-01', { categoryId: 'x', active: false })])]).toEqual(['rent']);
});

test('50/30/20', () => {
  expect(split503020(250000)).toEqual({ needs: 125000, wants: 75000, savings: 50000 });
});

test('suggested limits follow 50/30/20 and shares', async () => {
  const { suggestLimits } = await import('./budget');
  const s = suggestLimits(200000, [{ id: 'rent', group: 'needs', share: 0.6 }, { id: 'food', group: 'needs', share: 0.4 }, { id: 'fun', group: 'wants', share: 1 }, { id: 'save', group: 'savings', share: 1 }, { id: 'sal', group: 'income', share: 0 }]);
  expect(s).toEqual({ rent: 60000, food: 40000, fun: 60000, save: 40000 });
});

test('suggested limits never exceed income', async () => {
  const { suggestLimits } = await import('./budget');
  const { SEED_CATEGORIES } = await import('../db/seed');
  const s = suggestLimits(260000, SEED_CATEGORIES.map(([id, , , group, share]) => ({ id, group, share: share ?? 0 })));
  expect(Object.values(s).reduce((a, b) => a + b, 0)).toBe(260000);
});
