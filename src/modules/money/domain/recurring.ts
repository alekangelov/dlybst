import { stepAfter, type Every } from '../../../core/recurrence';
import { addDays, daysBetween, type ISODate } from './dates';
import type { Cents } from './money';
import type { Cadence, Recurring, Transaction } from './types';

const EVERY: Record<Cadence, Every> = { weekly: { n: 1, unit: 'week' }, monthly: { n: 1, unit: 'month' }, yearly: { n: 1, unit: 'year' } };

/** Shared recurrence engine (core/recurrence), in bdgt's three cadences. */
export function nextAfter(date: ISODate, cadence: Cadence, anchorDay?: number): ISODate {
  return stepAfter(date, EVERY[cadence], anchorDay);
}

export interface Occurrence {
  rec: Recurring;
  date: ISODate;
}

/** Unposted occurrences of active series within [from, to]. */
export function occurrences(recs: Recurring[], from: ISODate, to: ISODate): Occurrence[] {
  const out: Occurrence[] = [];
  for (const r of recs) {
    if (!r.active) continue;
    let d = r.nextDate;
    for (let guard = 0; d <= to && guard < 400; guard++) {
      if (d >= from) out.push({ rec: r, date: d });
      d = nextAfter(d, r.cadence, r.anchorDay);
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.rec.name.localeCompare(b.rec.name)));
}

/** Bills (amount < 0) that are overdue or due in the next `days` days. */
export function dueSoon(recs: Recurring[], today: ISODate, days = 7): Occurrence[] {
  return occurrences(
    recs.filter((r) => r.amount < 0),
    '0000-00-00',
    addDays(today, days),
  );
}

export const recTxId = (recId: string, date: ISODate) => `rec:${recId}:${date}`;

export function txFor(r: Recurring, date: ISODate, now: number): Transaction {
  return {
    id: recTxId(r.id, date),
    date,
    amount: r.amount,
    accountId: r.accountId,
    ...(r.categoryId ? { categoryId: r.categoryId } : {}),
    payee: r.name,
    recurringId: r.id,
    createdAt: now,
  };
}

/**
 * Everything auto-post should create today: every occurrence on or before `today` for autoPost series.
 * Transaction ids are deterministic, so running twice never double-posts.
 */
export function autoPostDue(recs: Recurring[], today: ISODate, now: number): { txs: Transaction[]; next: Map<string, ISODate> } {
  const txs: Transaction[] = [];
  const next = new Map<string, ISODate>();
  for (const r of recs) {
    if (!r.active || !r.autoPost || r.nextDate > today) continue;
    let d = r.nextDate;
    for (let guard = 0; d <= today && guard < 400; guard++) {
      txs.push(txFor(r, d, now));
      d = nextAfter(d, r.cadence, r.anchorDay);
    }
    next.set(r.id, d);
  }
  return { txs, next };
}

/** Monthly-equivalent cost (positive) of a series. */
export function monthlyCost(r: Recurring): Cents {
  const a = -r.amount;
  if (r.cadence === 'monthly') return a;
  if (r.cadence === 'yearly') return Math.round(a / 12);
  return Math.round((a * 52) / 12);
}

export function yearlyCost(r: Recurring): Cents {
  const a = -r.amount;
  return r.cadence === 'monthly' ? a * 12 : r.cadence === 'yearly' ? a : a * 52;
}

export function daysUntil(today: ISODate, date: ISODate): number {
  return daysBetween(today, date);
}
