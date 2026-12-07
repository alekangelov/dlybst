import { addDays, eachDay, weekdayMon, type ISODate } from '../../../core/dates';
import { circMean, circMedian, circSd, clockDiff, clockOf, mean, wrap } from './time';
import type { Nap, Night } from './types';

/** Usual times when there's no history yet. */
export const DEFAULT_BED = 23 * 60;
export const DEFAULT_WAKE = 7 * 60;
/** A night counts as "on target" when it's at most this short of the target. */
export const ON_TARGET_SLACK = 15;
/** Surplus sleep repays debt, but at most this much per night (you can't bank sleep ahead). */
export const REPAY_CAP = 60;
/** Rolling window for debt, consistency and usual times. */
export const WINDOW = 14;
/** Midpoint within this many minutes of the rolling median keeps a consistency streak. */
export const STEADY_MIN = 30;
/** Fewest nights before consistency is worth reporting. */
export const MIN_NIGHTS = 3;

type Span = Pick<Night, 'bedAt' | 'wakeAt'>;

/** Minutes between bed and wake. */
export const durationMin = (n: Span) => (n.wakeAt - n.bedAt) / 60_000;

/** Clock time halfway between bed and wake. */
export const midpointMin = (n: Span) => clockOf((n.bedAt + n.wakeAt) / 2);

/** Sane night length (0 < d ≤ 20 h). */
export const validDuration = (min: number) => min > 0 && min <= 20 * 60;

export const onTarget = (n: Span, targetMin: number) => durationMin(n) >= targetMin - ON_TARGET_SLACK;

export const byDate = (nights: Night[]) => [...nights].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt));

/** Nights whose wake date is in the `days` days ending `today` (inclusive), oldest first. */
export function inWindow(nights: Night[], today: ISODate, days: number): Night[] {
  const from = addDays(today, -(days - 1));
  return byDate(nights.filter((n) => n.date >= from && n.date <= today));
}

export const nightOn = (nights: Night[], date: ISODate) => nights.find((n) => n.date === date);

/** Nap minutes per date. */
export function napsByDate(naps: Nap[]): Map<ISODate, number> {
  const out = new Map<ISODate, number>();
  for (const n of naps) out.set(n.date, (out.get(n.date) ?? 0) + n.minutes);
  return out;
}

/**
 * Sleep debt over the 14 days ending `asOf`, in minutes. A running balance, oldest night first:
 * - a short night adds (target − slept);
 * - a long night repays its surplus, capped at REPAY_CAP (1 h) per night;
 * - the balance never drops below 0 (no credit in the bank).
 * "Slept" is the night plus that day's naps. Unlogged nights add nothing (we don't guess).
 */
export function sleepDebt(nights: Night[], naps: Nap[], targetMin: number, asOf: ISODate, days = WINDOW): number {
  const napMin = napsByDate(naps);
  let debt = 0;
  for (const n of inWindow(nights, asOf, days)) {
    const slept = durationMin(n) + (napMin.get(n.date) ?? 0);
    const gap = targetMin - slept;
    debt = gap > 0 ? debt + gap : Math.max(0, debt - Math.min(-gap, REPAY_CAP));
  }
  return Math.round(debt);
}

/** σ of sleep midpoints (minutes) over the nights in the 14 days ending `today`. Undefined with < 3 nights. */
export function consistency(nights: Night[], today: ISODate, days = WINDOW): number | undefined {
  const w = inWindow(nights, today, days);
  if (w.length < MIN_NIGHTS) return undefined;
  return circSd(w.map(midpointMin));
}

/** Usual bed and wake clock times: medians of the last `n` logged nights, falling back to 23:00 / 07:00. */
/** Nights shorter than this are fragments (a 1 a.m. "Woke up", a night shift) and don't define your rhythm. */
export const USUAL_MIN_MINUTES = 240;
/** Real nights needed before history replaces the 23:00 / 07:00 defaults. */
export const USUAL_MIN_NIGHTS = 3;

export function usualTimes(nights: Night[], n = WINDOW): { bed: number; wake: number; fromHistory: boolean } {
  const last = byDate(nights.filter((x) => (x.wakeAt - x.bedAt) / 60_000 >= USUAL_MIN_MINUTES)).slice(-n);
  if (last.length < USUAL_MIN_NIGHTS) return { bed: DEFAULT_BED, wake: DEFAULT_WAKE, fromHistory: false };
  return {
    bed: Math.round(circMedian(last.map((x) => clockOf(x.bedAt)))!),
    wake: Math.round(circMedian(last.map((x) => clockOf(x.wakeAt)))!),
    fromHistory: true,
  };
}

/** Tonight's bedtime: usual wake − target sleep − time to fall asleep. */
export const targetBedtime = (usualWake: number, targetMin: number, latencyMin: number) => wrap(usualWake - targetMin - latencyMin);

/** Free nights: Friday and Saturday nights, i.e. waking on Saturday or Sunday. */
export const isFreeNight = (n: Pick<Night, 'date'>) => weekdayMon(n.date) >= 5;

/**
 * Social jetlag: |mean midpoint on free nights − mean midpoint on work nights|, minutes.
 * Undefined unless there are at least 2 of each.
 */
export function socialJetlag(nights: Night[]): number | undefined {
  const free = nights.filter(isFreeNight).map(midpointMin);
  const work = nights.filter((n) => !isFreeNight(n)).map(midpointMin);
  if (free.length < 2 || work.length < 2) return undefined;
  return Math.abs(clockDiff(circMean(free)!, circMean(work)!));
}

/** Mean night length (minutes) over the `days` days ending today. */
export const avgDuration = (nights: Night[], today: ISODate, days: number) => mean(inWindow(nights, today, days).map(durationMin));

export interface Run {
  current: number;
  best: number;
}

/**
 * Runs of consecutive wake dates where `ok` holds. `current` is the run that ends with the latest
 * night, if that night is today or yesterday (last night may not be logged yet).
 */
export function runs(nights: Night[], today: ISODate, ok: (n: Night, i: number, all: Night[]) => boolean): Run {
  const all = byDate(nights);
  let best = 0;
  let run = 0;
  let prev: ISODate | undefined;
  for (let i = 0; i < all.length; i++) {
    const n = all[i]!;
    if (n.date === prev) continue;
    const good = ok(n, i, all);
    run = good ? (prev !== undefined && addDays(prev, 1) === n.date && run > 0 ? run + 1 : 1) : 0;
    best = Math.max(best, run);
    prev = n.date;
  }
  const current = prev !== undefined && prev >= addDays(today, -1) ? run : 0;
  return { current, best };
}

/** Nights in a row with a logged night. */
export const logRun = (nights: Night[], today: ISODate) => runs(nights, today, () => true);

/** Nights in a row on target. */
export const targetRun = (nights: Night[], targetMin: number, today: ISODate) => runs(nights, today, (n) => onTarget(n, targetMin));

/** Is this night's midpoint within ±30 min of the median midpoint of the 14 days ending that night? */
export function steadyAt(nights: Night[], date: ISODate): boolean {
  const w = inWindow(nights, date, WINDOW);
  const self = nightOn(w, date);
  if (!self || w.length < MIN_NIGHTS) return false;
  const med = circMedian(w.map(midpointMin))!;
  return Math.abs(clockDiff(midpointMin(self), med)) <= STEADY_MIN;
}

/** Nights in a row with a steady midpoint. */
export const steadyRun = (nights: Night[], today: ISODate) => runs(nights, today, (n) => steadyAt(nights, n.date));

/** Debt counts as cleared at or under this many minutes. */
export const DEBT_FREE_MIN = 30;

/** Nights in a row where the 14-day debt (as of that day) was cleared. */
export const debtFreeRun = (nights: Night[], naps: Nap[], targetMin: number, today: ISODate) =>
  runs(nights, today, (n) => sleepDebt(nights, naps, targetMin, n.date) <= DEBT_FREE_MIN);

/** One slot per day for the `days` days ending today (minutes slept, undefined when not logged). */
export function nightly(nights: Night[], today: ISODate, days: number): { date: ISODate; min: number | undefined }[] {
  const map = new Map(nights.map((n) => [n.date, durationMin(n)]));
  return eachDay(addDays(today, -(days - 1)), today).map((date) => ({ date, min: map.get(date) }));
}
