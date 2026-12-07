import type { ISODate } from '../../../core/dates';
import { durationMin } from './sleep';
import { fmtHours } from './time';
import type { Night } from './types';

/** Per wake date in [from, to]: hours slept that night, and quality when given. Days without a night are left out. */
export function dailyMetrics(nights: Night[], from: ISODate, to: ISODate): Map<ISODate, Record<string, number>> {
  const out = new Map<ISODate, Record<string, number>>();
  for (const n of [...nights].sort((a, b) => a.createdAt - b.createdAt)) {
    if (n.date < from || n.date > to) continue;
    const row: Record<string, number> = { sleep: Math.round((durationMin(n) / 60) * 100) / 100 };
    if (n.quality !== undefined) row.quality = n.quality;
    out.set(n.date, row);
  }
  return out;
}

/** Median split for insights, rounded to the half hour: ["after nights under 6.5 h", "after 6.5 h or more"]. */
export function sleepSplit(medianHours: number): [string, string] {
  const x = fmtHours(Math.round(medianHours * 2) / 2);
  return [`after nights under ${x} h`, `after ${x} h or more`];
}
