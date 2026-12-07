import type { CatBudget } from './budget';
import { addDays, daysBetween, type ISODate, type Period, weekdayMon } from './dates';
import { type CatIndex, inRange, kindOf } from './ledger';
import type { Cents } from './money';
import { occurrences } from './recurring';
import type { Recurring, Transaction } from './types';

export interface SafeInput {
  today: ISODate;
  period: Period;
  rows: CatBudget[];
  txs: Transaction[];
  catIndex: CatIndex;
  recs: Recurring[];
  /** Cash + checking + credit (owed is negative) right now. */
  liquid: Cents;
}

export interface Safe {
  /** What's left to spend today (can be negative). */
  today: Cents;
  /** Even split of the pool over the remaining days, as of this morning. */
  perDay: Cents;
  /** Allowance for the rest of this week (to Sunday or payday), minus today's spend. */
  week: Cents;
  /** Total flexible money left for the period. */
  pool: Cents;
  /** Even split from tomorrow on, if nothing else is spent today. */
  tomorrow: Cents;
  daysLeft: number;
  spentToday: Cents;
  /** Share of the period's flexible budget already used, 0..1+. */
  used: number;
  flexAvailable: Cents;
  flexSpent: Cents;
  billsLeft: Cents;
  incomeLeft: Cents;
  savingsLeft: Cents;
  /** The tighter of budget and cash decides. */
  limitedBy: 'budget' | 'cash';
  /** A flat daily budget for the period (flexible budget ÷ days): used to judge past days. */
  dailyBudget: Cents;
}

/** True when the transaction is flexible spending (not a fixed bill category, not savings, not income). */
export function isFlexSpend(t: Transaction, catIndex: CatIndex, fixed: Set<string>): boolean {
  if (kindOf(t, catIndex) !== 'spend') return false;
  return !t.categoryId || !fixed.has(t.categoryId);
}

/**
 * Safe to spend = min(flexible budget left, cash left after bills, expected income and planned savings),
 * split evenly over the days until payday.
 */
export function safeToSpend(i: SafeInput): Safe {
  const { today, period } = i;
  const flexRows = i.rows.filter((r) => !r.fixed);
  const fixed = new Set(i.rows.filter((r) => r.fixed).map((r) => r.cat.id));
  const flexAvailable = flexRows.reduce((s, r) => s + Math.max(0, r.available), 0);

  const periodTxs = inRange(i.txs, period.start, period.end);
  let flexSpent = 0;
  let spentToday = 0;
  for (const t of periodTxs) {
    if (!isFlexSpend(t, i.catIndex, fixed)) continue;
    flexSpent -= t.amount;
    if (t.date === today) spentToday -= t.amount;
  }

  const upcoming = occurrences(i.recs, today, period.end).filter((o) => o.date >= today);
  // Overdue unposted bills still need paying.
  const overdue = occurrences(i.recs, '0000-00-00', addDays(today, -1)).filter((o) => o.rec.amount < 0);
  const billsLeft = [...upcoming, ...overdue].filter((o) => o.rec.amount < 0).reduce((s, o) => s - o.rec.amount, 0);
  const incomeLeft = upcoming.filter((o) => o.rec.amount > 0).reduce((s, o) => s + o.rec.amount, 0);
  const savingsLeft = i.rows.filter((r) => r.cat.group === 'savings').reduce((s, r) => s + Math.max(0, r.available - r.spent), 0);

  const flexLeft = flexAvailable - flexSpent;
  const cashLeft = i.liquid + incomeLeft - billsLeft - savingsLeft;
  const hasBudget = flexAvailable > 0;
  const pool = hasBudget ? Math.min(flexLeft, cashLeft) : cashLeft;
  const limitedBy = hasBudget && flexLeft <= cashLeft ? 'budget' : 'cash';

  const daysLeft = Math.max(1, daysBetween(today, period.end) + 1);
  const morning = pool + spentToday;
  const perDay = Math.floor(Math.max(0, morning) / daysLeft);
  const weekDays = Math.min(7 - weekdayMon(today), daysLeft);
  const dailyBudget = Math.floor(flexAvailable / period.days);

  return {
    today: perDay - spentToday,
    perDay,
    week: perDay * weekDays - spentToday,
    pool,
    tomorrow: daysLeft > 1 ? Math.floor(Math.max(0, pool) / (daysLeft - 1)) : 0,
    daysLeft,
    spentToday,
    used: flexAvailable > 0 ? flexSpent / flexAvailable : 0,
    flexAvailable,
    flexSpent,
    billsLeft,
    incomeLeft,
    savingsLeft,
    limitedBy,
    dailyBudget,
  };
}

export type AffordVerdict = 'easy' | 'today' | 'stretch' | 'no';

export interface Afford {
  verdict: AffordVerdict;
  /** New even split for the remaining days after buying it. */
  newPerDay: Cents;
  /** How many days of allowance it eats. */
  days: number;
  /** Hours of work at the user's hourly rate, if income is known. */
  hours?: number;
  /** Pool left after buying it. */
  poolAfter: Cents;
}

/** "Can I afford it?" — what a purchase does to the rest of the period. */
export function canAfford(price: Cents, s: Safe, monthlyIncome?: Cents, hoursPerMonth = 160): Afford {
  const poolAfter = s.pool - price;
  const tomorrowDays = Math.max(1, s.daysLeft - 1);
  // Spread what's left after today's allowance and the purchase over the remaining days.
  const newPerDay = s.daysLeft <= 1 ? Math.max(0, poolAfter) : Math.floor(Math.max(0, poolAfter - Math.max(0, s.today)) / tomorrowDays);
  const days = s.perDay > 0 ? price / s.perDay : Infinity;
  const verdict: AffordVerdict = price <= s.today * 0.5 ? 'easy' : price <= s.today ? 'today' : poolAfter >= 0 ? 'stretch' : 'no';
  const hours = monthlyIncome && monthlyIncome > 0 ? price / (monthlyIncome / hoursPerMonth) : undefined;
  return { verdict, newPerDay, days, poolAfter, ...(hours !== undefined ? { hours } : {}) };
}
