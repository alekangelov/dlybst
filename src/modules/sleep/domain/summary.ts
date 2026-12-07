import { daysBetween, weekStart, type ISODate } from '../../../core/dates';
import {
  avgDuration, consistency, debtFreeRun, durationMin, inWindow, logRun, midpointMin, nightly, nightOn, onTarget, type Run, sleepDebt, socialJetlag, steadyRun,
  targetBedtime, targetRun, usualTimes,
} from './sleep';
import { circSd } from './time';
import type { Nap, Night, SleepSettings } from './types';

/** Debt at or above this (minutes) puts the card in warning. */
export const DEBT_WARN = 5 * 60;

export interface WeekScore {
  score: number;
  label: string;
}

/**
 * This week's score (Monday → today), 0..100:
 * - 60%: share of the week's nights on target. Nights not logged count as missed, except tonight-ish
 *   (today's night) while it isn't logged yet.
 * - 40%: consistency, 1 − σ(midpoint)/60 min (clamped), from this week's nights (needs 2), else the 14-day σ.
 * Undefined when nothing was logged in the last 14 days.
 */
export function weekScore(nights: Night[], s: Pick<SleepSettings, 'targetMin'>, today: ISODate): WeekScore | undefined {
  if (!inWindow(nights, today, 14).length) return undefined;
  const week = inWindow(nights, today, daysBetween(weekStart(today), today) + 1);
  const elapsed = daysBetween(weekStart(today), today) + (nightOn(week, today) ? 1 : 0);
  const share = elapsed ? week.filter((n) => onTarget(n, s.targetMin)).length / elapsed : 0;
  const sd = week.length >= 2 ? circSd(week.map(midpointMin)) : consistency(nights, today);
  const steady = sd === undefined ? 0 : Math.max(0, Math.min(1, 1 - sd / 60));
  const score = Math.round(100 * (0.6 * share + 0.4 * steady));
  const label = score >= 80 ? 'Rested' : score >= 60 ? 'Solid week' : score >= 40 ? 'Uneven week' : 'Short week';
  return { score, label };
}

export interface Milestone {
  id: string;
  title: string;
  detail: string;
  unlocked: boolean;
  progress: number;
}

const ms = (id: string, title: string, detail: string, have: number, need: number): Milestone => ({
  id, title, detail, unlocked: have >= need, progress: Math.max(0, Math.min(1, have / need)),
});

export function milestones(x: { nights: Night[]; total: number; target: Run; steady: Run; debtFree: Run }): Milestone[] {
  return [
    ms('first', 'First night', 'Log your first night', x.total, 1),
    ms('target7', 'Seven on target', '7 nights in a row on target', x.target.best, 7),
    ms('logged30', 'Thirty nights', '30 nights logged', x.total, 30),
    ms('steady7', 'Steady week', '7 nights in a row within 30 min of your usual midpoint', x.steady.best, 7),
    ms('steady21', 'Clockwork', '21 nights in a row within 30 min of your usual midpoint', x.steady.best, 21),
    ms('debtfree', 'Debt-free week', '7 nights in a row with sleep debt under 30 min', x.debtFree.best, 7),
  ];
}

export interface Summary {
  /** Today's night (you woke up today). */
  last?: Night;
  lastMin?: number;
  /** 14-day debt, minutes. */
  debt: number;
  /** σ of midpoints, minutes (undefined with < 3 nights). */
  sigma?: number;
  usual: { bed: number; wake: number; fromHistory: boolean };
  /** Tonight's bedtime, clock minutes. */
  bedBy: number;
  avg7?: number;
  avg30?: number;
  /** Social jetlag over the last 30 days, minutes. */
  jetlag?: number;
  logStreak: Run;
  targetStreak: Run;
  steadyStreak: Run;
  debtFreeStreak: Run;
  week?: WeekScore;
  milestones: Milestone[];
  last14: { date: ISODate; min: number | undefined }[];
  total: number;
}

/** Everything the screens show, from the raw rows. */
export function summarize(nights: Night[], naps: Nap[], s: Pick<SleepSettings, 'targetMin' | 'latencyMin'>, today: ISODate): Summary {
  const last = nightOn(nights, today);
  const usual = usualTimes(nights);
  const targetStreak = targetRun(nights, s.targetMin, today);
  const steadyStreak = steadyRun(nights, today);
  const debtFreeStreak = debtFreeRun(nights, naps, s.targetMin, today);
  const total = new Set(nights.map((n) => n.date)).size;
  return {
    ...(last ? { last, lastMin: durationMin(last) } : {}),
    debt: sleepDebt(nights, naps, s.targetMin, today),
    sigma: consistency(nights, today),
    usual,
    bedBy: targetBedtime(usual.wake, s.targetMin, s.latencyMin),
    avg7: avgDuration(nights, today, 7),
    avg30: avgDuration(nights, today, 30),
    jetlag: socialJetlag(inWindow(nights, today, 30)),
    logStreak: logRun(nights, today),
    targetStreak,
    steadyStreak,
    debtFreeStreak,
    week: weekScore(nights, s, today),
    milestones: milestones({ nights, total, target: targetStreak, steady: steadyStreak, debtFree: debtFreeStreak }),
    last14: nightly(nights, today, 14),
    total,
  };
}
