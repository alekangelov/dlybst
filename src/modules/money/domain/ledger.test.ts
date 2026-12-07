import { describe, expect, test } from 'vitest';
import { balanceAt, indexCats, kindOf, netWorthAt, normPayee, spendOf } from './ledger';
import { acc, cat, tx } from './fixtures';

const ci = indexCats([cat('food', 'needs'), cat('sal', 'income'), cat('save', 'savings')]);

describe('ledger', () => {
  test('kinds', () => {
    expect(kindOf(tx('d', -100, 'food'), ci)).toBe('spend');
    expect(kindOf(tx('d', 100, 'food'), ci)).toBe('spend');
    expect(kindOf(tx('d', 100, 'sal'), ci)).toBe('income');
    expect(kindOf(tx('d', -100, undefined, { transferId: 'x' }), ci)).toBe('transfer');
    expect(kindOf(tx('d', -100, 'save', { transferId: 'x' }), ci)).toBe('saving');
    expect(kindOf(tx('d', 100), ci)).toBe('income');
    expect(spendOf([tx('d', -500, 'food'), tx('d', 200, 'food'), tx('d', -900, undefined, { transferId: 'x' })], ci)).toBe(300);
  });
  test('balance uses the latest snapshot then later transactions', () => {
    const a = acc('inv', 'investment', 100000, { openedOn: '2026-01-01' });
    const txs = [tx('2026-02-01', 5000, undefined, { accountId: 'inv' }), tx('2026-04-01', 7000, undefined, { accountId: 'inv' })];
    const snaps = [{ id: 's', accountId: 'inv', date: '2026-03-01', balance: 120000 }];
    expect(balanceAt(a, txs, snaps, '2026-02-15')).toBe(105000);
    expect(balanceAt(a, txs, snaps, '2026-03-15')).toBe(120000);
    expect(balanceAt(a, txs, snaps, '2026-04-15')).toBe(127000);
  });
  test('opening balance excludes transactions on the opening day', () => {
    const a = acc('chk', 'checking', 1000, { openedOn: '2026-12-07' });
    expect(balanceAt(a, [tx('2026-12-07', -100), tx('2026-12-08', -200)], [], '2026-12-08')).toBe(800);
  });
  test('net worth splits assets and debts', () => {
    const accs = [acc('chk', 'checking', 500000), acc('loan', 'loan', -200000)];
    expect(netWorthAt(accs, [], [], '2026-12-07')).toEqual({ assets: 500000, debts: -200000, net: 300000 });
  });
  test('normPayee', () => {
    expect(normPayee('LIDL 1234 BRATISLAVA*')).toBe('lidl bratislava');
    expect(normPayee('POS Platba kartou: Starbucks #22')).toBe('starbucks');
  });
});
