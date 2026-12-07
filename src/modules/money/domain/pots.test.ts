import { describe, expect, test } from 'vitest';
import { approxTotal, potBudgetId, potCurrencies, potSlice, type PotInput } from './pots';
import { acc, cat, tx } from './fixtures';

const base = (): PotInput => ({
  settings: { currency: 'EUR', income: 250000, defaultAccountId: 'chk' },
  accounts: [acc('chk', 'checking', 1000), acc('czk', 'checking', 50000, { currency: 'CZK' }), acc('old', 'checking', 0, { currency: 'USD', archived: true })],
  categories: [{ ...cat('food', 'needs'), limit: 30000, limitsBy: { CZK: 600000 } }, { ...cat('fun', 'wants'), limit: 10000 }],
  transactions: [tx('2026-01-02', -500, 'food', { accountId: 'chk' }), tx('2026-01-02', -12000, 'food', { accountId: 'czk' })],
  budgets: [
    { id: '2026-01-01:food', period: '2026-01-01', categoryId: 'food', limit: 40000 },
    { id: 'CZK|2026-01-01:food', period: '2026-01-01', categoryId: 'food', limit: 700000, currency: 'CZK' },
  ],
  recurring: [],
  goals: [{ id: 'g', name: 'Trip', target: 100000, createdAt: 0 }],
  snapshots: [],
  quickPayees: [{ id: 'q', payee: 'Lidl', amount: -3500 }, { id: 'q2', payee: 'Albert', amount: -30000, accountId: 'czk' }],
});

describe('currency pots', () => {
  test('lists active currencies, main first', () => {
    expect(potCurrencies(base().accounts, 'EUR')).toEqual(['EUR', 'CZK']);
    expect(potCurrencies([], 'EUR')).toEqual(['EUR']);
  });

  test('main pot keeps its own accounts, limits, overrides and income', () => {
    const m = potSlice(base(), 'EUR');
    expect(m.accounts.map((a) => a.id)).toEqual(['chk']);
    expect(m.transactions).toHaveLength(1);
    expect(m.categories[0]!.limit).toBe(30000);
    expect(m.budgets.map((b) => b.id)).toEqual(['2026-01-01:food']);
    expect(m.settings.income).toBe(250000);
    expect(m.goals).toHaveLength(1);
    expect(m.quickPayees.map((q) => q.id)).toEqual(['q']);
  });

  test('a foreign pot gets its limits under plain ids, no income, no main-only goals', () => {
    const c = potSlice(base(), 'CZK');
    expect(c.settings.currency).toBe('CZK');
    expect(c.settings.income).toBeUndefined();
    expect(c.settings.defaultAccountId).toBe('czk');
    expect(c.accounts.map((a) => a.id)).toEqual(['czk']);
    expect(c.transactions.map((t) => t.amount)).toEqual([-12000]);
    expect(c.categories.find((x) => x.id === 'food')!.limit).toBe(600000);
    expect(c.categories.find((x) => x.id === 'fun')!.limit).toBeUndefined();
    expect(c.budgets).toEqual([{ id: '2026-01-01:food', period: '2026-01-01', categoryId: 'food', limit: 700000, currency: 'CZK' }]);
    expect(c.goals).toEqual([]);
    expect(c.quickPayees.map((q) => q.id)).toEqual(['q2']);
  });

  test('override ids', () => {
    expect(potBudgetId('EUR', 'EUR', '2026-01-01', 'food')).toBe('2026-01-01:food');
    expect(potBudgetId('CZK', 'EUR', '2026-01-01', 'food')).toBe('CZK|2026-01-01:food');
  });

  test('approximate total needs a rate for every non-empty foreign pot', () => {
    const pots = [{ currency: 'EUR', net: 100000 }, { currency: 'CZK', net: 2500000 }, { currency: 'USD', net: 0 }];
    expect(approxTotal(pots, 'EUR', undefined)).toBeUndefined();
    expect(approxTotal(pots, 'EUR', { CZK: 25 })).toBe(200000);
  });
});
