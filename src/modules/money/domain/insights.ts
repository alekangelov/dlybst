import { addDays, addMonths, daysBetween, type ISODate, monthEnd, type Period, shiftPeriod, weekdayMon } from './dates';
import { type CatIndex, incomeOf, inRange, netWorthAt, savedOf, spendByCategory, spendOf } from './ledger';
import type { Cents } from './money';
import { monthlyCost, yearlyCost } from './recurring';
import type { Account, Recurring, Snapshot, Transaction } from './types';

export interface Mover {
  categoryId: string;
  now: Cents;
  before: Cents;
  delta: Cents;
}

/**
 * Biggest category changes: this period so far vs the same number of days of the previous period.
 */
export function movers(txs: Transaction[], cats: CatIndex, p: Period, today: ISODate, startDay: number, n = 3): Mover[] {
  const to = today < p.end ? today : p.end;
  const elapsed = daysBetween(p.start, to);
  const prev = shiftPeriod(p, -1, startDay);
  const prevTo = addDays(prev.start, Math.min(elapsed, prev.days - 1));
  const a = spendByCategory(inRange(txs, p.start, to), cats);
  const b = spendByCategory(inRange(txs, prev.start, prevTo), cats);
  const ids = new Set([...a.keys(), ...b.keys()]);
  const out: Mover[] = [];
  for (const id of ids) {
    if (cats.get(id)?.group === 'savings') continue;
    const now = a.get(id) ?? 0;
    const before = b.get(id) ?? 0;
    if (now === before) continue;
    out.push({ categoryId: id, now, before, delta: now - before });
  }
  return out.sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta)).slice(0, n);
}

export function subscriptions(recs: Recurring[]): { items: Recurring[]; monthly: Cents; yearly: Cents } {
  const items = recs.filter((r) => r.active && r.amount < 0).sort((a, b) => monthlyCost(b) - monthlyCost(a));
  return { items, monthly: items.reduce((s, r) => s + monthlyCost(r), 0), yearly: items.reduce((s, r) => s + yearlyCost(r), 0) };
}

/** Average spend per weekday (Mon..Sun) over the `weeks` full weeks before `today`. */
export function spendByWeekday(txs: Transaction[], cats: CatIndex, today: ISODate, weeks = 12): Cents[] {
  const to = addDays(today, -1);
  const from = addDays(to, -(weeks * 7) + 1);
  const sums = [0, 0, 0, 0, 0, 0, 0];
  for (const t of inRange(txs, from, to)) {
    const s = spendOf([t], cats);
    if (s) sums[weekdayMon(t.date)]! += s;
  }
  return sums.map((s) => Math.round(s / weeks));
}

export interface PeriodSummary {
  period: Period;
  income: Cents;
  spend: Cents;
  saved: Cents;
  /** (income − spend) / income, or undefined without income. */
  rate?: number;
}

export function summarize(txs: Transaction[], cats: CatIndex, p: Period): PeriodSummary {
  const t = inRange(txs, p.start, p.end);
  const income = incomeOf(t, cats);
  const spend = spendOf(t, cats);
  const saved = savedOf(t, cats);
  return { period: p, income, spend, saved, ...(income > 0 ? { rate: (income - spend) / income } : {}) };
}

/** Last `n` periods ending with `p`, oldest first. */
export function history(txs: Transaction[], cats: CatIndex, p: Period, startDay: number, n: number): PeriodSummary[] {
  const out: PeriodSummary[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(summarize(txs, cats, shiftPeriod(p, -i, startDay)));
  return out;
}

/** Net worth at each month end (and today), from the first account's opening on. */
export function netWorthSeries(accs: Account[], txs: Transaction[], snaps: Snapshot[], today: ISODate, months = 12) {
  const first = accs.reduce((a, x) => (x.openedOn && x.openedOn < a ? x.openedOn : a), today);
  const out: ({ date: ISODate } & ReturnType<typeof netWorthAt>)[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const date = i === 0 ? today : monthEnd(addMonths(today, -i));
    if (date < first && i !== 0) continue;
    out.push({ date, ...netWorthAt(accs, txs, snaps, date) });
  }
  return out;
}
