import { addDays, type ISODate } from './dates';
import type { Cents } from './money';
import type { Account, AccountKind, Category, Snapshot, Transaction } from './types';

/** Transfers move money between your own accounts: never spending, never income. */
export const isTransfer = (t: Transaction) => t.transferId !== undefined;

export type CatIndex = Map<string, Category>;

export const indexCats = (cats: Category[]): CatIndex => new Map(cats.map((c) => [c.id, c]));

/** Spending/income classification of one transaction. */
export function kindOf(t: Transaction, cats: CatIndex): 'spend' | 'income' | 'saving' | 'transfer' {
  const c = t.categoryId ? cats.get(t.categoryId) : undefined;
  if (isTransfer(t)) return c?.group === 'savings' && t.amount < 0 ? 'saving' : 'transfer';
  if (c?.group === 'income') return 'income';
  if (c?.group === 'savings') return 'saving';
  if (!c) return t.amount > 0 ? 'income' : 'spend';
  return 'spend'; // refunds in an expense category reduce spend
}

/** Net spend of a set of transactions (positive number = money out). Refunds reduce it. */
export function spendOf(txs: Transaction[], cats: CatIndex): Cents {
  let s = 0;
  for (const t of txs) if (kindOf(t, cats) === 'spend') s -= t.amount;
  return s;
}

export function incomeOf(txs: Transaction[], cats: CatIndex): Cents {
  let s = 0;
  for (const t of txs) if (kindOf(t, cats) === 'income') s += t.amount;
  return s;
}

/** Money put into savings categories (positive). */
export function savedOf(txs: Transaction[], cats: CatIndex): Cents {
  let s = 0;
  for (const t of txs) if (kindOf(t, cats) === 'saving') s -= t.amount;
  return s;
}

export function inRange(txs: Transaction[], from: ISODate, to: ISODate): Transaction[] {
  return txs.filter((t) => t.date >= from && t.date <= to);
}

/** Spend per category id ('' = uncategorised). */
export function spendByCategory(txs: Transaction[], cats: CatIndex): Map<string, Cents> {
  const m = new Map<string, Cents>();
  for (const t of txs) {
    const k = kindOf(t, cats);
    if (k !== 'spend' && k !== 'saving') continue;
    const id = t.categoryId ?? '';
    m.set(id, (m.get(id) ?? 0) - t.amount);
  }
  return m;
}

/** Spend per day. */
export function spendByDay(txs: Transaction[], cats: CatIndex, only?: (t: Transaction) => boolean): Map<ISODate, Cents> {
  const m = new Map<ISODate, Cents>();
  for (const t of txs) {
    if (kindOf(t, cats) !== 'spend' || (only && !only(t))) continue;
    m.set(t.date, (m.get(t.date) ?? 0) - t.amount);
  }
  return m;
}

/** Balance at the end of `date`: the latest snapshot on or before it plus transactions after that snapshot. */
export function balanceAt(acc: Account, txs: Transaction[], snaps: Snapshot[], date: ISODate): Cents {
  let base = acc.openingBalance;
  let from = acc.openedOn ? addDays(acc.openedOn, 1) : '0000-00-00';
  let best: Snapshot | undefined;
  for (const s of snaps) if (s.accountId === acc.id && s.date <= date && (!best || s.date > best.date)) best = s;
  if (best && (!acc.openedOn || best.date >= acc.openedOn)) {
    base = best.balance;
    from = addDays(best.date, 1);
  }
  let b = base;
  for (const t of txs) if (t.accountId === acc.id && t.date >= from && t.date <= date) b += t.amount;
  return b;
}

export const LIQUID: AccountKind[] = ['cash', 'checking'];
export const ASSET_KINDS: AccountKind[] = ['cash', 'checking', 'savings', 'investment', 'property', 'land', 'vehicle', 'asset'];
export const DEBT_KINDS: AccountKind[] = ['credit', 'loan'];
/** Kinds whose balance is a valuation: updating it saves a dated snapshot instead of an adjustment transaction. */
export const VALUED_KINDS: AccountKind[] = ['investment', 'loan', 'property', 'land', 'vehicle', 'asset'];
/** Owned things that aren't money: never part of cash, safe to spend or savings; only net worth. */
export const HOLDING_KINDS: AccountKind[] = ['property', 'land', 'vehicle', 'asset'];

export type WorthGroup = 'cash' | 'savings' | 'investments' | 'property' | 'other' | 'debts';
export const WORTH_GROUP: Record<AccountKind, WorthGroup> = {
  cash: 'cash', checking: 'cash', savings: 'savings', investment: 'investments',
  property: 'property', land: 'property', vehicle: 'other', asset: 'other', credit: 'debts', loan: 'debts',
};
export const WORTH_LABEL: Record<WorthGroup, string> = {
  cash: 'Cash & current', savings: 'Savings', investments: 'Investments', property: 'Real estate & land', other: 'Vehicles & other', debts: 'Loans & cards',
};

/** Net worth split by kind of holding (non-zero groups only, in a fixed order). Debts are negative. */
export function netWorthBreakdown(accs: Account[], txs: Transaction[], snaps: Snapshot[], date: ISODate): { group: WorthGroup; value: Cents }[] {
  const by = new Map<WorthGroup, Cents>();
  for (const a of accs) {
    if (a.archived || (a.openedOn && a.openedOn > date)) continue;
    const g = WORTH_GROUP[a.kind];
    by.set(g, (by.get(g) ?? 0) + balanceAt(a, txs, snaps, date));
  }
  return (Object.keys(WORTH_LABEL) as WorthGroup[]).filter((g) => (by.get(g) ?? 0) !== 0).map((g) => ({ group: g, value: by.get(g)! }));
}

export function netWorthAt(accs: Account[], txs: Transaction[], snaps: Snapshot[], date: ISODate): { assets: Cents; debts: Cents; net: Cents } {
  let assets = 0;
  let debts = 0;
  for (const a of accs) {
    if (a.openedOn && a.openedOn > date) continue;
    const b = balanceAt(a, txs, snaps, date);
    if (b >= 0) assets += b;
    else debts += b;
  }
  return { assets, debts, net: assets + debts };
}

export function sumBalances(accs: Account[], kinds: AccountKind[], txs: Transaction[], snaps: Snapshot[], date: ISODate): Cents {
  let s = 0;
  for (const a of accs) if (!a.archived && kinds.includes(a.kind)) s += balanceAt(a, txs, snaps, date);
  return s;
}

/** Lowercase, drop digits, card noise and punctuation: "LIDL 1234 BRATISLAVA*" → "lidl bratislava". */
export function normPayee(p: string | undefined): string {
  return (p ?? '')
    .toLowerCase()
    .replace(/\b(pos|card|visa|mastercard|platba|kartou|purchase|payment|sepa|ref)\b/g, ' ')
    .replace(/[0-9*#_/\\.,:;()[\]{}"'+-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
