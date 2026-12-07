import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, test } from 'vitest';
import { exportData, importData, parseBackup } from './backup';
import { makeRepo, type Repo } from './repo';
import { createDb } from './schema';

let repo: Repo;
let n = 0;

beforeEach(async () => {
  repo = makeRepo(createDb(`test-${n++}`));
  await repo.ensureSeeded('2026-12-01');
});

const onboard = () =>
  repo.completeOnboarding(
    {
      currency: 'EUR', monthStartDay: 25, income: 250000,
      accounts: [{ name: 'Current', kind: 'checking', balance: 100000 }, { name: 'Savings', kind: 'savings', balance: 500000 }],
      limits: { groceries: 30000, rent: 80000 },
      bills: [{ name: 'Rent', amount: 80000, categoryId: 'rent', day: 1, cadence: 'monthly' }, { name: 'Phone', amount: 2000, day: 31, cadence: 'monthly' }],
    },
    '2026-12-07',
  );

describe('seed + onboarding', () => {
  test('seeds once', async () => {
    await repo.ensureSeeded();
    expect(await repo.db.categories.count()).toBe(20);
    expect(await repo.needsOnboarding()).toBe(true);
  });
  test('onboarding sets accounts, limits, bills', async () => {
    await onboard();
    const s = await repo.settings();
    expect(s).toMatchObject({ onboarded: true, monthStartDay: 25, income: 250000, startedOn: '2026-12-07' });
    expect(await repo.db.accounts.count()).toBe(2);
    expect((await repo.db.categories.get('groceries'))?.limit).toBe(30000);
    expect((await repo.db.categories.get('coffee'))?.limit).toBeUndefined();
    const recs = await repo.db.recurring.orderBy('nextDate').toArray();
    expect(recs.map((r) => [r.name, r.nextDate, r.amount])).toEqual([['Phone', '2026-12-31', -2000], ['Rent', '2027-01-01', -80000]]);
    expect(recs.every((r) => r.accountId === s.defaultAccountId)).toBe(true);
  });
});

describe('transactions', () => {
  test('transfer legs stay in sync and delete together (undo restores)', async () => {
    const [out] = await repo.addTransfer('a', 'b', 5000, '2026-12-07', { categoryId: 'savings' });
    expect(out).toMatchObject({ amount: -5000, categoryId: 'savings' });
    await repo.updateTransaction(out!.id, { amount: -7000, date: '2026-12-08' });
    const legs = await repo.db.transactions.toArray();
    expect(legs.map((l) => [l.amount, l.date]).sort()).toEqual([[-7000, '2026-12-08'], [7000, '2026-12-08']]);
    const removed = await repo.deleteTransaction(out!.id);
    expect(removed).toHaveLength(2);
    expect(await repo.db.transactions.count()).toBe(0);
    await repo.restore(removed);
    expect(await repo.db.transactions.count()).toBe(2);
  });
  test('transfer to the same account is refused', async () => {
    await expect(repo.addTransfer('a', 'a', 1, '2026-12-07')).rejects.toThrow();
  });
  test('empty optional fields are dropped', async () => {
    const t = await repo.addTransaction({ date: '2026-12-07', amount: -100, accountId: 'a', payee: '', note: undefined });
    expect(Object.keys(t).sort()).toEqual(['accountId', 'amount', 'createdAt', 'date', 'id']);
  });
});

describe('recurring', () => {
  test('auto-post is idempotent', async () => {
    await repo.saveRecurring({ name: 'Netflix', amount: -1299, accountId: 'a', cadence: 'monthly', nextDate: '2026-11-21', autoPost: true, active: true });
    expect(await repo.runAutoPost('2026-12-25')).toBe(2);
    expect(await repo.runAutoPost('2026-12-25')).toBe(0);
    expect(await repo.db.transactions.count()).toBe(2);
  });
  test('mark paid posts and advances', async () => {
    const id = await repo.saveRecurring({ name: 'Rent', amount: -80000, accountId: 'a', cadence: 'monthly', nextDate: '2027-01-31', autoPost: false, active: true });
    await repo.markPaid(id);
    await repo.markPaid(id);
    expect((await repo.db.recurring.get(id))?.nextDate).toBe('2027-03-31');
    expect((await repo.db.transactions.toArray()).map((t) => t.date).sort()).toEqual(['2027-01-31', '2027-02-28']);
  });
});

describe('extras', () => {
  test('no-spend toggles', async () => {
    expect(await repo.toggleNoSpend('2026-12-07')).toBe(true);
    expect(await repo.toggleNoSpend('2026-12-07')).toBe(false);
  });
  test('wishlist: bought records the expense, skipped does not', async () => {
    const a = await repo.addWish('Headphones', 29900, 'shopping', 0);
    const b = await repo.addWish('Jacket', 12000, undefined, 0);
    await repo.decideWish(a, 'bought', 'acc', 49 * 3600e3);
    await repo.decideWish(b, 'skipped', 'acc', 49 * 3600e3);
    await repo.decideWish(b, 'bought', 'acc', 50 * 3600e3); // already decided: ignored
    const txs = await repo.db.transactions.toArray();
    expect(txs).toHaveLength(1);
    expect(txs[0]).toMatchObject({ amount: -29900, categoryId: 'shopping', payee: 'Headphones' });
  });
  test('rules + CSV import', async () => {
    await repo.rememberRule('LIDL 1234', 'groceries');
    await repo.rememberRule('Lidl 99', 'shopping'); // same normalised text → replaces
    expect(await repo.db.rules.count()).toBe(1);
    await repo.importRows([{ line: 2, date: '2026-12-01', amount: -2340, payee: 'LIDL BRATISLAVA', hash: '2026-12-01|-2340|lidl bratislava' }], 'acc');
    expect((await repo.db.transactions.toArray())[0]?.categoryId).toBe('shopping');
    expect(await repo.existingHashes()).toEqual(['2026-12-01|-2340|lidl bratislava']);
  });
  test('celebrate keeps first-seen time', async () => {
    await repo.celebrate(['a'], 1);
    await repo.celebrate(['a', 'b'], 2);
    expect((await repo.settings()).celebrated).toEqual([{ id: 'a', at: 1 }, { id: 'b', at: 2 }]);
  });
  test('demo data loads and is integer cents', async () => {
    await repo.loadDemo('2026-12-07', Date.UTC(2026, 11, 7));
    const txs = await repo.db.transactions.toArray();
    expect(txs.length).toBeGreaterThan(150);
    expect(txs.every((t) => Number.isInteger(t.amount))).toBe(true);
    expect(txs.every((t) => t.date <= '2026-12-07')).toBe(true);
  });
});

describe('backup', () => {
  test('round trip and validation', async () => {
    await onboard();
    await repo.addTransaction({ date: '2026-12-07', amount: -320, accountId: 'a', payee: 'Coffee' });
    const file = await exportData(repo.db);
    const parsed = parseBackup(JSON.stringify(file));
    const other = makeRepo(createDb(`test-${n++}`));
    await importData(other.db, parsed);
    expect(await other.db.transactions.count()).toBe(1);
    expect((await other.settings()).monthStartDay).toBe(25);
    expect(() => parseBackup('{')).toThrow('Not a JSON file');
    expect(() => parseBackup('{"app":"wrk"}')).toThrow('Not a bdgt backup');
    const bad = structuredClone(file);
    (bad.data.transactions[0] as { amount: number }).amount = 3.2;
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('non-integer');
  });
  test('wipe reseeds', async () => {
    await onboard();
    await repo.wipe();
    expect(await repo.needsOnboarding()).toBe(true);
    expect(await repo.db.accounts.count()).toBe(0);
  });
});

test('running setup again keeps accounts and bills', async () => {
  await onboard();
  await onboard();
  expect(await repo.db.accounts.count()).toBe(2);
  expect(await repo.db.recurring.count()).toBe(2);
});
