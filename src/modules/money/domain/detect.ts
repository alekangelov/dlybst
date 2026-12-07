import { addDays, addMonths, daysBetween, type ISODate } from './dates';
import { isTransfer, normPayee } from './ledger';
import type { Cents } from './money';
import type { Cadence, Recurring, Transaction } from './types';

export interface Suggestion {
  /** normalised payee, also the dismiss key */
  key: string;
  payee: string;
  amount: Cents; // negative
  cadence: Cadence;
  nextDate: ISODate;
  categoryId?: string;
  accountId: string;
  count: number;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

const mostCommon = <T,>(xs: T[]): T | undefined => {
  const m = new Map<T, number>();
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
  let best: T | undefined;
  let n = 0;
  for (const [k, v] of m) if (v > n) [best, n] = [k, v];
  return best;
};

const CADENCES: { cadence: Cadence; days: number; tol: number; min: number }[] = [
  { cadence: 'weekly', days: 7, tol: 1, min: 4 },
  { cadence: 'monthly', days: 30.4, tol: 4, min: 3 },
  { cadence: 'yearly', days: 365, tol: 12, min: 2 },
];

/**
 * Subscription detective: same payee, similar amount, at a steady weekly/monthly/yearly rhythm,
 * not already tracked as recurring and still active (last charge within ~1.5 intervals).
 */
export function detectRecurring(txs: Transaction[], recs: Recurring[], today: ISODate, dismissed: string[] = []): Suggestion[] {
  const known = new Set([...recs.map((r) => normPayee(r.name)), ...dismissed]);
  const groups = new Map<string, Transaction[]>();
  const from = addDays(today, -800);
  for (const t of txs) {
    if (t.amount >= 0 || isTransfer(t) || t.recurringId || t.date < from) continue;
    const k = normPayee(t.payee);
    if (!k || known.has(k)) continue;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(t);
  }
  const out: Suggestion[] = [];
  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    list.sort((a, b) => (a.date < b.date ? -1 : 1));
    // One charge per date: keep the first.
    const byDate = list.filter((t, i) => i === 0 || t.date !== list[i - 1]!.date);
    const amt = median(byDate.map((t) => t.amount));
    const similar = byDate.filter((t) => Math.abs(t.amount - amt) <= Math.max(150, Math.abs(amt) * 0.12));
    if (similar.length < 2) continue;
    const gaps = similar.slice(1).map((t, i) => daysBetween(similar[i]!.date, t.date));
    const g = median(gaps);
    const c = CADENCES.find((c) => Math.abs(g - c.days) <= c.tol);
    if (!c || similar.length < c.min) continue;
    // Most gaps must fit the rhythm.
    const fit = gaps.filter((x) => Math.abs(x - c.days) <= c.tol * 1.5).length;
    if (fit / gaps.length < 0.7) continue;
    const last = similar.at(-1)!;
    if (daysBetween(last.date, today) > c.days * 1.5) continue;
    const nextDate = c.cadence === 'weekly' ? addDays(last.date, 7) : addMonths(last.date, c.cadence === 'monthly' ? 1 : 12);
    const cat = mostCommon(similar.map((t) => t.categoryId).filter((x): x is string => !!x));
    out.push({
      key,
      payee: last.payee ?? key,
      amount: Math.round(amt),
      cadence: c.cadence,
      nextDate,
      accountId: mostCommon(similar.map((t) => t.accountId))!,
      count: similar.length,
      ...(cat ? { categoryId: cat } : {}),
    });
  }
  return out.sort((a, b) => a.amount - b.amount);
}
