import { daysBetween, type ISODate, type Period, periodFor, shiftPeriod } from './dates';
import { type CatIndex, inRange, kindOf, spendByCategory } from './ledger';
import type { Cents } from './money';
import type { Budget, Category, Recurring, Transaction } from './types';

export type PaceStatus = 'ok' | 'tight' | 'over';

export interface CatBudget {
  cat: Category;
  limit: Cents;
  /** Carried from earlier periods (rollover): + unused, − overspent. */
  carry: Cents;
  available: Cents;
  spent: Cents;
  left: Cents;
  /** What pace allows to have been spent by today. */
  expected: Cents;
  /** 0..1 of the period elapsed (today included). */
  elapsed: number;
  status: PaceStatus;
  projected: Cents;
  /** Paid by a recurring bill: pace doesn't apply. */
  fixed: boolean;
}

export const budgetId = (period: ISODate, categoryId: string) => `${period}:${categoryId}`;

export function limitFor(cat: Category, period: ISODate, budgets: Budget[] | Map<string, Budget>): Cents {
  const b = budgets instanceof Map ? budgets.get(budgetId(period, cat.id)) : budgets.find((x) => x.id === budgetId(period, cat.id));
  return b ? b.limit : (cat.limit ?? 0);
}

/** Categories paid by an active recurring bill are fixed costs. */
export function fixedCategoryIds(recs: Recurring[]): Set<string> {
  return new Set(recs.filter((r) => r.active && r.amount < 0 && r.categoryId).map((r) => r.categoryId!));
}

export function elapsedOf(p: Period, today: ISODate): number {
  if (today < p.start) return 0;
  if (today > p.end) return 1;
  return (daysBetween(p.start, today) + 1) / p.days;
}

export interface BudgetCtx {
  cats: Category[];
  catIndex: CatIndex;
  budgets: Map<string, Budget>;
  txs: Transaction[];
  startDay: number;
  /** Rollover counts from this date's period (the day budgeting started). */
  since: ISODate;
  fixed: Set<string>;
}

/** Carry into `p` for a rollover category: Σ(limit − spent) of earlier periods since `since`. At most 24 periods. */
export function carryInto(cat: Category, p: Period, ctx: BudgetCtx): Cents {
  if (!cat.rollover) return 0;
  const first = periodFor(ctx.since, ctx.startDay);
  let carry = 0;
  let q = first;
  for (let i = 0; i < 24 && q.start < p.start; i++) {
    const spent = spendByCategory(inRange(ctx.txs, q.start, q.end), ctx.catIndex).get(cat.id) ?? 0;
    carry += limitFor(cat, q.key, ctx.budgets) - spent;
    q = shiftPeriod(q, 1, ctx.startDay);
  }
  return carry;
}

export function paceStatus(spent: Cents, available: Cents, expected: Cents, fixed: boolean): PaceStatus {
  if (spent > available && spent > 0) return 'over';
  if (fixed) return 'ok';
  const tol = Math.max(100, Math.round(available * 0.05));
  return spent > expected + tol ? 'tight' : 'ok';
}

export function categoryBudgets(p: Period, today: ISODate, ctx: BudgetCtx): CatBudget[] {
  const spentMap = spendByCategory(inRange(ctx.txs, p.start, p.end), ctx.catIndex);
  const elapsed = elapsedOf(p, today);
  return ctx.cats
    .filter((c) => c.group !== 'income' && (!c.archived || spentMap.has(c.id)))
    .map((cat) => {
      const limit = limitFor(cat, p.key, ctx.budgets);
      const carry = carryInto(cat, p, ctx);
      const available = limit + carry;
      const spent = spentMap.get(cat.id) ?? 0;
      const fixed = ctx.fixed.has(cat.id) || cat.group === 'savings';
      const expected = Math.round(Math.max(0, available) * elapsed);
      const projected = fixed ? Math.max(spent, available) : elapsed > 0 ? Math.round(spent / elapsed) : spent;
      return { cat, limit, carry, available, spent, left: available - spent, expected, elapsed, status: paceStatus(spent, available, expected, fixed), projected, fixed };
    });
}

export interface GroupTotal {
  limit: Cents;
  available: Cents;
  spent: Cents;
}

export function totals(rows: CatBudget[]): GroupTotal {
  let limit = 0;
  let available = 0;
  let spent = 0;
  for (const r of rows) {
    limit += r.limit;
    available += r.available;
    spent += r.spent;
  }
  return { limit, available, spent };
}

/** Spend in the period not attributed to a budgeted category (uncategorised). */
export function uncategorisedSpend(p: Period, ctx: BudgetCtx): Cents {
  let s = 0;
  for (const t of inRange(ctx.txs, p.start, p.end)) if (!t.categoryId && kindOf(t, ctx.catIndex) === 'spend') s -= t.amount;
  return s;
}

/** 50/30/20 starting suggestion: amount per group from monthly income. */
export function split503020(income: Cents): Record<'needs' | 'wants' | 'savings', Cents> {
  const needs = Math.round((income * 0.5) / 100) * 100;
  const wants = Math.round((income * 0.3) / 100) * 100;
  return { needs, wants, savings: Math.max(0, income - needs - wants) };
}

export interface PeriodOverview {
  available: Cents;
  spent: Cents;
  left: Cents;
  projected: Cents;
  over: number;
  tight: number;
  elapsed: number;
}

/** Needs + wants totals for a period, uncategorised spend included. */
export function periodOverview(rows: CatBudget[], uncategorised: Cents): PeriodOverview {
  const spendRows = rows.filter((r) => r.cat.group === 'needs' || r.cat.group === 'wants');
  const t = totals(spendRows);
  const elapsed = rows[0]?.elapsed ?? 0;
  const spent = t.spent + uncategorised;
  const projected = spendRows.reduce((s, r) => s + r.projected, 0) + (elapsed > 0 ? Math.round(uncategorised / elapsed) : uncategorised);
  return { available: t.available, spent, left: t.available - spent, projected, over: rows.filter((r) => r.status === 'over').length, tight: rows.filter((r) => r.status === 'tight').length, elapsed };
}

/** Starting limits: 50/30/20 of income, spread over categories by their share, rounded to whole tens. */
export function suggestLimits(income: Cents, cats: { id: string; group: CategoryGroupLike; share: number }[]): Record<string, Cents> {
  const split = split503020(income);
  const out: Record<string, Cents> = {};
  for (const g of ['needs', 'wants', 'savings'] as const) {
    const gc = cats.filter((c) => c.group === g && c.share > 0);
    const sum = gc.reduce((s, c) => s + c.share, 0);
    let used = 0;
    for (const c of gc) {
      out[c.id] = Math.floor((split[g] * c.share) / sum / 1000) * 1000;
      used += out[c.id]!;
    }
    // The rounding leftover goes to the biggest slice, so the group adds up exactly.
    const big = [...gc].sort((a, b) => b.share - a.share)[0];
    if (big) out[big.id]! += split[g] - used;
  }
  return out;
}
type CategoryGroupLike = 'needs' | 'wants' | 'savings' | 'income';
