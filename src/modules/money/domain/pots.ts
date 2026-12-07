import { budgetId } from './budget';
import type { Account, Budget, Category, Goal, QuickPayee, Recurring, Snapshot, Transaction } from './types';
import type { Cents } from './money';

/**
 * Currency pots: every account belongs to one currency (unset = the main currency). Each pot is budgeted on its
 * own with no conversion: its own safe to spend, budgets, stats and net worth. Manual rates only feed an
 * approximate combined net worth.
 */
export const accCurrency = (a: Pick<Account, 'currency'>, main: string) => a.currency ?? main;

/** Currencies with at least one active account, main first, then alphabetical. Always includes main. */
export function potCurrencies(accounts: Account[], main: string): string[] {
  const set = new Set(accounts.filter((a) => !a.archived).map((a) => accCurrency(a, main)));
  set.delete(main);
  return [main, ...[...set].sort()];
}

/** Stored id of a period override in a pot. Main keeps the old `${period}:${categoryId}` ids. */
export const potBudgetId = (currency: string, main: string, period: string, categoryId: string) =>
  currency === main ? budgetId(period, categoryId) : `${currency}|${budgetId(period, categoryId)}`;

export interface PotInput {
  settings: { currency: string; income?: Cents; defaultAccountId?: string; mainCurrency?: string };
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring: Recurring[];
  goals: Goal[];
  snapshots: Snapshot[];
  quickPayees: QuickPayee[];
}

/**
 * The slice of data that belongs to one currency pot, shaped like the whole (so the existing budget, safe-to-spend
 * and stats code runs on it unchanged): its accounts and their transactions, snapshots, bills and quick payees;
 * categories carrying that pot's default limits; that pot's period overrides under their plain ids.
 * Income, goals without an account, wishes and check-ins stay with the main pot.
 */
export function potSlice<T extends PotInput>(d: T, currency: string): T {
  const main = d.settings.currency;
  const isMain = currency === main;
  const accounts = d.accounts.filter((a) => accCurrency(a, main) === currency);
  const ids = new Set(accounts.map((a) => a.id));
  const budgets = d.budgets
    .filter((b) => (b.currency ?? main) === currency)
    .map((b) => (isMain ? b : { ...b, id: budgetId(b.period, b.categoryId) }));
  const categories = isMain ? d.categories : d.categories.map((c) => {
    const limit = c.limitsBy?.[currency];
    const { limit: _main, ...rest } = c;
    return limit ? { ...rest, limit } : rest;
  });
  const settings = {
    ...d.settings,
    currency,
    mainCurrency: main,
    ...(isMain ? {} : { income: undefined }),
    defaultAccountId: d.settings.defaultAccountId && ids.has(d.settings.defaultAccountId) ? d.settings.defaultAccountId : accounts.find((a) => !a.archived)?.id,
  };
  return {
    ...d,
    settings,
    accounts,
    categories,
    budgets,
    transactions: d.transactions.filter((t) => ids.has(t.accountId)),
    recurring: d.recurring.filter((r) => ids.has(r.accountId)),
    snapshots: d.snapshots.filter((s) => ids.has(s.accountId)),
    quickPayees: d.quickPayees.filter((q) => (q.accountId ? ids.has(q.accountId) : isMain)),
    goals: d.goals.filter((g) => (g.accountId ? ids.has(g.accountId) : isMain)),
  };
}

/**
 * Approximate combined net worth in the main currency from manual rates (`rates[C]` = units of C per 1 main).
 * Undefined if any pot with a non-zero net worth has no rate.
 */
export function approxTotal(pots: { currency: string; net: Cents }[], main: string, rates: Record<string, number> | undefined): Cents | undefined {
  let total = 0;
  for (const p of pots) {
    if (p.currency === main) total += p.net;
    else if (p.net !== 0) {
      const r = rates?.[p.currency];
      if (!r || !(r > 0)) return undefined;
      total += p.net / r;
    }
  }
  return Math.round(total);
}
