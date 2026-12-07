import { addDays, addMonths, daysBetween, eachDay, weekdayMon } from '../../../core/dates';
import type { Entry, ISODate, Mood } from './types';

/** Entries by date. */
export const indexByDate = (entries: readonly Entry[]) => new Map(entries.map((e) => [e.date, e]));

/**
 * Consecutive days with an entry, ending today — or yesterday while today isn't written yet,
 * so the streak doesn't break before the day is over.
 */
export function currentStreak(written: ReadonlySet<ISODate>, today: ISODate): number {
  let d = written.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (written.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** Longest run of consecutive days ever (future-dated entries ignored). */
export function bestStreak(written: ReadonlySet<ISODate>, today: ISODate): number {
  const days = [...written].filter((d) => d <= today).sort();
  let best = 0;
  let run = 0;
  let prev: ISODate | undefined;
  for (const d of days) {
    run = prev !== undefined && daysBetween(prev, d) === 1 ? run + 1 : 1;
    if (run > best) best = run;
    prev = d;
  }
  return best;
}

/** Same month-day `years` years earlier; 29 Feb falls back to 28 Feb in non-leap years. */
export const yearsAgo = (d: ISODate, years: number): ISODate => addMonths(d, -12 * years);

export interface Memory {
  /** "1 year ago", "2 years ago", "A month ago", "A week ago". */
  label: string;
  entry: Entry;
}

/**
 * "On this day": entries on the same month-day in earlier years (newest first). On 28 Feb in a
 * non-leap year, 29 Feb entries count too. When there are none, falls back to a month ago and a week ago.
 */
export function onThisDay(byDate: ReadonlyMap<ISODate, Entry>, today: ISODate): Memory[] {
  const md = today.slice(5);
  const leapFallback = md === '02-28' && addDays(today, 1).slice(5) === '03-01';
  const years: Memory[] = [];
  for (const e of byDate.values()) {
    if (e.date >= today) continue;
    const emd = e.date.slice(5);
    if (emd !== md && !(leapFallback && emd === '02-29')) continue;
    const n = Number(today.slice(0, 4)) - Number(e.date.slice(0, 4));
    if (n < 1) continue;
    years.push({ label: n === 1 ? '1 year ago' : `${n} years ago`, entry: e });
  }
  if (years.length) return years.sort((a, b) => (a.entry.date < b.entry.date ? 1 : -1));
  const out: Memory[] = [];
  const month = byDate.get(addMonths(today, -1));
  if (month) out.push({ label: 'A month ago', entry: month });
  const week = byDate.get(addDays(today, -7));
  if (week) out.push({ label: 'A week ago', entry: week });
  return out;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : undefined);

/** Average mood over the last `days` days including today; undefined without any mood in range. */
export function moodAverage(entries: readonly Entry[], today: ISODate, days: number): number | undefined {
  const from = addDays(today, -(days - 1));
  return avg(entries.filter((e) => e.mood !== undefined && e.date >= from && e.date <= today).map((e) => e.mood!));
}

export interface WeekdayMood {
  /** 0 = Monday … 6 = Sunday. */
  dow: number;
  avg?: number;
  n: number;
}

/** Average mood per weekday, Monday first. */
export function moodByWeekday(entries: readonly Entry[]): WeekdayMood[] {
  const buckets: number[][] = Array.from({ length: 7 }, () => []);
  for (const e of entries) if (e.mood !== undefined) buckets[weekdayMon(e.date)]!.push(e.mood);
  return buckets.map((b, dow) => ({ dow, avg: avg(b), n: b.length }));
}

/** Weekday with the highest average mood (earliest wins ties); undefined without moods. */
export function bestWeekday(week: readonly WeekdayMood[]): number | undefined {
  let best: WeekdayMood | undefined;
  for (const w of week) if (w.avg !== undefined && (best?.avg === undefined || w.avg > best.avg)) best = w;
  return best?.dow;
}

export interface TagStat {
  tag: string;
  count: number;
  /** Average mood on entries with this tag (only those with a mood). */
  mood?: number;
}

/** Tag usage and mood, most used first (ties alphabetical). */
export function tagStats(entries: readonly Entry[]): TagStat[] {
  const m = new Map<string, { count: number; moods: number[] }>();
  for (const e of entries) {
    for (const t of e.tags) {
      const s = m.get(t) ?? { count: 0, moods: [] };
      s.count++;
      if (e.mood !== undefined) s.moods.push(e.mood);
      m.set(t, s);
    }
  }
  return [...m.entries()]
    .map(([tag, s]) => ({ tag, count: s.count, mood: avg(s.moods) }))
    .sort((a, b) => b.count - a.count || (a.tag < b.tag ? -1 : 1));
}

/**
 * Mood → heatmap level (0..4). No entry or no mood = 0. The five moods share four shades:
 * Rough and Low (1, 2) are the dimmest, Okay 2, Good 3, and only a Great day gets full white.
 */
export function moodLevel(mood: Mood | undefined): 0 | 1 | 2 | 3 | 4 {
  if (mood === undefined) return 0;
  return mood <= 2 ? 1 : ((mood - 1) as 2 | 3 | 4);
}

export interface MoodCell {
  date: ISODate;
  level: 0 | 1 | 2 | 3 | 4;
  /** Written but without a mood (drawn outlined). */
  mark: boolean;
  mood?: Mood;
  written: boolean;
}

/** Maps a calendar grid (e.g. `heatWeeks(today, 17)`) to mood cells. */
export function moodCells(byDate: ReadonlyMap<ISODate, Entry>, grid: readonly (readonly ISODate[])[]): MoodCell[][] {
  return grid.map((week) =>
    week.map((date) => {
      const e = byDate.get(date);
      return { date, level: moodLevel(e?.mood), mark: !!e && e.mood === undefined, mood: e?.mood, written: !!e };
    }),
  );
}

/**
 * When the current stretch of journaling started: the first entry after the last gap of more than
 * `gap` days. Keeps an old one-off entry (or an imported one) from counting a year of "didn't write".
 */
export function trackingSince(written: ReadonlySet<ISODate>, today: ISODate, gap = 30): ISODate | undefined {
  const days = [...written].filter((d) => d <= today).sort();
  let since = days[0];
  for (let i = 1; i < days.length; i++) if (daysBetween(days[i - 1]!, days[i]!) > gap) since = days[i];
  return since;
}

/**
 * Insight metrics per day in [from, to]: `mood` (1..5, days with a mood) and `wrote` (1/0 for each day
 * since journaling started). Today counts only once written; future days never.
 */
export function dailyMetrics(entries: readonly Entry[], from: ISODate, to: ISODate, today: ISODate): Map<ISODate, Record<string, number>> {
  const out = new Map<ISODate, Record<string, number>>();
  const byDate = indexByDate(entries);
  const since = trackingSince(new Set(byDate.keys()), today);
  if (!since) return out;
  const start = from < since ? since : from;
  const end = to < today ? to : byDate.has(today) ? today : addDays(today, -1);
  if (start > end) return out;
  for (const d of eachDay(start, end)) {
    const e = byDate.get(d);
    out.set(d, e?.mood !== undefined ? { wrote: 1, mood: e.mood } : { wrote: e ? 1 : 0 });
  }
  return out;
}
