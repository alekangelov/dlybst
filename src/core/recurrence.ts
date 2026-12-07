import { addDays, addMonths, type ISODate } from './dates';

/** A repeat interval: every n days / weeks / months / years. */
export interface Every {
  n: number;
  unit: 'day' | 'week' | 'month' | 'year';
}

/**
 * The occurrence after `date`. Month/year steps keep `anchorDay` (a 31st series stays on month end).
 * Shared by money's recurring bills and home's chores.
 */
export function stepAfter(date: ISODate, every: Every, anchorDay?: number): ISODate {
  const n = Math.max(1, Math.round(every.n));
  switch (every.unit) {
    case 'day': return addDays(date, n);
    case 'week': return addDays(date, 7 * n);
    case 'month': return addMonths(date, n, anchorDay);
    case 'year': return addMonths(date, 12 * n, anchorDay);
  }
}

/** Every occurrence from `next` up to `to` (inclusive), at most `limit`. */
export function occurrencesUntil(next: ISODate, to: ISODate, every: Every, anchorDay?: number, limit = 400): ISODate[] {
  const out: ISODate[] = [];
  let d = next;
  for (let i = 0; d <= to && i < limit; i++) {
    out.push(d);
    d = stepAfter(d, every, anchorDay);
  }
  return out;
}

/** Catch-up: the first occurrence strictly after `day`, starting from `next`. */
export function firstAfter(next: ISODate, day: ISODate, every: Every, anchorDay?: number): ISODate {
  let d = next;
  for (let i = 0; d <= day && i < 2000; i++) d = stepAfter(d, every, anchorDay);
  return d;
}

/** Days per interval (approximate for months/years), for sorting and "how overdue relative to cadence". */
export const everyDays = (e: Every) => e.n * (e.unit === 'day' ? 1 : e.unit === 'week' ? 7 : e.unit === 'month' ? 30.44 : 365.25);

export function everyLabel(e: Every): string {
  const unit = e.unit;
  if (e.n === 1) return unit === 'day' ? 'Daily' : unit === 'week' ? 'Weekly' : unit === 'month' ? 'Monthly' : 'Yearly';
  return `Every ${e.n} ${unit}s`;
}
