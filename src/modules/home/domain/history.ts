import { addDays, daysBetween, eachDay, type ISODate, monthEnd, toISO, weekStart } from '../../../core/dates';
import type { Item, LogEntry } from './types';

/** Look back at most this far (keeps loops bounded on old data). */
const HORIZON = 800;

const dayOfMs = (ms: number) => toISO(new Date(ms));

/** First day the module has anything (earliest item or log entry), or undefined when empty. */
export function sinceDay(items: Item[], log: LogEntry[]): ISODate | undefined {
  let min: ISODate | undefined;
  for (const it of items) {
    const d = dayOfMs(it.createdAt);
    if (!min || d < min) min = d;
  }
  for (const e of log) if (!min || e.date < min) min = e.date;
  return min;
}

/** First day with a log entry. */
export const firstLogDay = (log: LogEntry[]): ISODate | undefined => log.reduce<ISODate | undefined>((m, e) => (!m || e.date < m ? e.date : m), undefined);

/**
 * Days that ended with something overdue (end-of-day view): for a resolved entry, every day after its due date
 * and before the day it was done; for an open active item, every day after its due date up to and including today.
 */
export function overdueDays(items: Item[], log: LogEntry[], today: ISODate): Set<ISODate> {
  const out = new Set<ISODate>();
  const floor = addDays(today, -HORIZON);
  const add = (from: ISODate, to: ISODate) => {
    const a = from < floor ? floor : from;
    const b = to > today ? today : to;
    if (a <= b) for (const d of eachDay(a, b)) out.add(d);
  };
  for (const e of log) add(addDays(e.due, 1), addDays(e.date, -1));
  for (const it of items) if (it.active && it.nextDate < today) add(addDays(it.nextDate, 1), today);
  return out;
}

/** Consecutive days with nothing overdue, ending today. */
export function cleanStreak(items: Item[], log: LogEntry[], today: ISODate): number {
  const since = sinceDay(items, log);
  if (!since || since > today) return 0;
  const bad = overdueDays(items, log, today);
  let n = 0;
  for (let d = today; d >= since && !bad.has(d) && n < HORIZON; d = addDays(d, -1)) n++;
  return n;
}

/** Longest run of days with nothing overdue. */
export function bestStreak(items: Item[], log: LogEntry[], today: ISODate): number {
  const since = sinceDay(items, log);
  if (!since || since > today) return 0;
  const bad = overdueDays(items, log, today);
  const from = since < addDays(today, -HORIZON) ? addDays(today, -HORIZON) : since;
  let best = 0;
  let run = 0;
  for (const d of eachDay(from, today)) {
    run = bad.has(d) ? 0 : run + 1;
    if (run > best) best = run;
  }
  return best;
}

export const onTime = (e: LogEntry) => e.action === 'done' && e.date <= e.due;

export interface Rate {
  onTime: number;
  total: number;
  /** 0..1, undefined when nothing was done. */
  rate?: number;
}

/** Share of done entries (skips excluded) finished on or before their due date, optionally from a day on. */
export function onTimeRate(log: LogEntry[], from?: ISODate): Rate {
  const done = log.filter((e) => e.action === 'done' && (!from || e.date >= from));
  const ok = done.filter(onTime).length;
  return { onTime: ok, total: done.length, ...(done.length ? { rate: ok / done.length } : {}) };
}

/** Chores done per day. */
export function doneByDay(log: LogEntry[]): Map<ISODate, number> {
  const out = new Map<ISODate, number>();
  for (const e of log) if (e.action === 'done') out.set(e.date, (out.get(e.date) ?? 0) + 1);
  return out;
}

export interface WeekCount {
  start: ISODate;
  done: number;
}

/** Done counts for the last `weeks` weeks (Monday first), oldest first, ending with the current week. */
export function donePerWeek(log: LogEntry[], today: ISODate, weeks = 8): WeekCount[] {
  const cur = weekStart(today);
  const out: WeekCount[] = Array.from({ length: weeks }, (_, i) => ({ start: addDays(cur, -(weeks - 1 - i) * 7), done: 0 }));
  const idx = new Map(out.map((w, i) => [w.start, i]));
  for (const e of log) {
    if (e.action !== 'done' || e.date > today) continue;
    const i = idx.get(weekStart(e.date));
    if (i !== undefined) out[i]!.done++;
  }
  return out;
}

export interface WeekScore {
  score: number;
  label: string;
  onTime: number;
  total: number;
}

export function weekLabel(score: number, total: number): string {
  if (total === 0) return 'Quiet week';
  if (score >= 90) return 'Tidy week';
  if (score >= 70) return 'Mostly on top';
  if (score >= 40) return 'Catching up';
  return 'Falling behind';
}

/**
 * This week's on-time share: entries due this week (skips left out) plus anything still overdue.
 * Items due today and not done yet don't count against it.
 */
export function weekScore(items: Item[], log: LogEntry[], today: ISODate): WeekScore {
  const start = weekStart(today);
  const ws = log.filter((e) => e.action === 'done' && e.due >= start && e.due <= today);
  const late = items.filter((it) => it.active && it.nextDate < today).length;
  const ok = ws.filter(onTime).length;
  const total = ws.length + late;
  const score = total ? Math.round((100 * ok) / total) : 100;
  return { score, label: weekLabel(score, total), onTime: ok, total };
}

/** A completed calendar month (fully tracked) where nothing ended a day overdue and every due entry was done on time. */
export function cleanMonths(items: Item[], log: LogEntry[], today: ISODate, minEntries = 3): ISODate[] {
  const since = sinceDay(items, log);
  if (!since) return [];
  const bad = overdueDays(items, log, today);
  const out: ISODate[] = [];
  const curMonth = `${today.slice(0, 8)}01`;
  let m = since.slice(8) === '01' ? since : addDays(monthEnd(since), 1);
  for (let guard = 0; m < curMonth && guard < 40; guard++) {
    const end = monthEnd(m);
    const entries = log.filter((e) => e.due >= m && e.due <= end && e.action === 'done');
    const clean = entries.length >= minEntries && entries.every(onTime) && !eachDay(m, end).some((d) => bad.has(d));
    if (clean) out.push(m);
    m = addDays(end, 1);
  }
  return out;
}

export interface Milestone {
  id: string;
  title: string;
  detail: string;
  unlocked: boolean;
  progress: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function milestones(items: Item[], log: LogEntry[], today: ISODate): Milestone[] {
  const best = bestStreak(items, log, today);
  const done = log.filter((e) => e.action === 'done').length;
  const admin = new Set(items.filter((i) => i.kind === 'admin').map((i) => i.id));
  const adminDone = log.filter((e) => e.action === 'done' && admin.has(e.itemId));
  const adminLate = items.some((i) => i.kind === 'admin' && i.active && i.nextDate < today);
  const adminEarly = adminDone.filter(onTime).length;
  const adminAll = adminDone.length > 0 && adminEarly === adminDone.length && !adminLate;
  const month = cleanMonths(items, log, today).length > 0;
  return [
    { id: 'clean30', title: 'Clean month', detail: '30 days with nothing overdue', unlocked: best >= 30, progress: clamp01(best / 30) },
    { id: 'done10', title: 'Ten done', detail: '10 chores done', unlocked: done >= 10, progress: clamp01(done / 10) },
    { id: 'done50', title: 'Fifty done', detail: '50 chores done', unlocked: done >= 50, progress: clamp01(done / 50) },
    {
      id: 'admin',
      title: 'Ahead of the paperwork',
      detail: 'Every admin item handled before it was due',
      unlocked: adminAll,
      progress: adminAll ? 1 : adminDone.length ? clamp01(adminEarly / adminDone.length) * 0.99 : 0,
    },
    { id: 'month', title: 'On time all month', detail: 'A calendar month with everything done on time', unlocked: month, progress: month ? 1 : clamp01(best / 31) * 0.99 },
  ];
}

/** Insights: chores done per day, only from the first logged day up to today (no invented zeros before tracking). */
export function choresDaily(log: LogEntry[], from: ISODate, to: ISODate, today: ISODate): Map<ISODate, Record<string, number>> {
  const out = new Map<ISODate, Record<string, number>>();
  const first = firstLogDay(log);
  if (!first) return out;
  const start = from < first ? first : from;
  const end = to > today ? today : to;
  if (start > end) return out;
  const done = doneByDay(log);
  for (const d of eachDay(start, end)) out.set(d, { chores: done.get(d) ?? 0 });
  return out;
}

/** "Skipped", "Done on time", "Done 3 days late", "Done 2 days early". */
export function entryLabel(e: LogEntry): string {
  if (e.action === 'skip') return 'Skipped';
  const late = daysBetween(e.due, e.date);
  if (late === 0) return 'Done on time';
  const n = Math.abs(late);
  return `Done ${n} ${n === 1 ? 'day' : 'days'} ${late > 0 ? 'late' : 'early'}`;
}
