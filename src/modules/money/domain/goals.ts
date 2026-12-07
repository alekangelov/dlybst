import { addMonths, daysBetween, type ISODate } from './dates';
import type { Cents } from './money';

export interface GoalProgress {
  current: Cents;
  target: Cents;
  pct: number;
  left: Cents;
  done: boolean;
  /** Needed per month to hit `by`. */
  perMonth?: Cents;
  /** Projected finish at the recent saving pace. */
  eta?: ISODate;
  /** On pace for the deadline? undefined without a deadline. */
  onPace?: boolean;
}

/**
 * @param monthlyPace recent average monthly growth (positive) of the linked account or manual savings.
 */
export function goalProgress(current: Cents, target: Cents, today: ISODate, by?: ISODate, monthlyPace?: Cents): GoalProgress {
  const left = Math.max(0, target - current);
  const done = current >= target;
  const pct = target > 0 ? Math.max(0, Math.min(1, current / target)) : 0;
  const out: GoalProgress = { current, target, pct, left, done };
  if (!done && by) {
    const months = Math.max(1, daysBetween(today, by) / 30.4);
    out.perMonth = Math.ceil(left / months / 100) * 100;
  }
  if (!done && monthlyPace && monthlyPace > 0) {
    const months = Math.ceil(left / monthlyPace);
    if (months <= 600) out.eta = addMonths(today, months);
  }
  if (!done && by) out.onPace = out.eta !== undefined && out.eta <= by;
  return out;
}

/** Average monthly change over a series of [date, balance] points spanning at least a month. */
export function monthlyPace(points: { date: ISODate; value: Cents }[]): Cents | undefined {
  if (points.length < 2) return undefined;
  const a = points[0]!;
  const b = points.at(-1)!;
  const days = daysBetween(a.date, b.date);
  if (days < 28) return undefined;
  return Math.round(((b.value - a.value) / days) * 30.4);
}
