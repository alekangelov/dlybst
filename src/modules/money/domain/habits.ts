import { addDays, eachDay, type ISODate, weekStart } from './dates';
import type { Cents } from './money';

/**
 * Daily facts the score, streaks and heatmap are built from. Everything is computed by the caller
 * from the ledger so these functions stay tiny and testable.
 */
export interface DayFacts {
  /** Flexible spend that day (positive). */
  spend: Map<ISODate, Cents>;
  /** Days with at least one transaction entered. */
  logged: Set<ISODate>;
  /** Days marked "No spend today". */
  noSpend: Set<ISODate>;
  /** Days money went into savings. */
  saved: Set<ISODate>;
  /** The flat daily budget (flexible budget ÷ period days) per day. */
  budgetFor: (d: ISODate) => Cents;
  /** Wants categories over their budget at the end of that day. */
  wantsOverOn: (d: ISODate) => number;
  /** First day of data: nothing is scored before it. */
  since: ISODate;
}

export const isLogged = (f: DayFacts, d: ISODate) => f.logged.has(d) || f.noSpend.has(d);
export const underBudget = (f: DayFacts, d: ISODate) => (f.spend.get(d) ?? 0) <= f.budgetFor(d);

export interface WeekScore {
  start: ISODate;
  end: ISODate;
  score: number;
  parts: { under: number; logged: number; impulse: number; saved: number };
  /** Days counted so far (1..7). */
  days: number;
  label: string;
}

export const SCORE_MAX = { under: 40, logged: 25, impulse: 15, saved: 20 } as const;

export function scoreLabel(score: number, partial: boolean): string {
  if (score >= 90) return partial ? 'Flawless so far' : 'Flawless week';
  if (score >= 70) return partial ? 'Strong pace' : 'Strong week';
  if (score >= 50) return partial ? 'Holding' : 'Decent week';
  return partial ? 'Room to recover' : 'Rough week';
}

/** Weekly score 0–100. A running week is scored on its elapsed days. */
export function scoreWeek(f: DayFacts, anyDay: ISODate, today: ISODate): WeekScore {
  const start = weekStart(anyDay);
  const end = addDays(start, 6);
  const last = end < today ? end : today;
  const days = eachDay(start > f.since ? start : f.since, last);
  const n = Math.max(1, days.length);
  const under = days.filter((d) => underBudget(f, d)).length;
  const logged = days.filter((d) => isLogged(f, d)).length;
  const over = f.wantsOverOn(last);
  const saved = days.some((d) => f.saved.has(d));
  const parts = {
    under: Math.round((SCORE_MAX.under * under) / n),
    logged: Math.round((SCORE_MAX.logged * logged) / n),
    impulse: Math.max(0, SCORE_MAX.impulse - over * 8),
    saved: saved ? SCORE_MAX.saved : 0,
  };
  const score = days.length === 0 ? 0 : parts.under + parts.logged + parts.impulse + parts.saved;
  return { start, end, score, parts, days: days.length, label: scoreLabel(score, last < end) };
}

/** Completed weeks from the week of `since` up to last week, oldest first. */
export function scoreHistory(f: DayFacts, today: ISODate): WeekScore[] {
  const out: WeekScore[] = [];
  const thisWeek = weekStart(today);
  for (let w = weekStart(f.since); w < thisWeek; w = addDays(w, 7)) out.push(scoreWeek(f, w, today));
  return out;
}

export const STREAK_MIN = 70;

/** Consecutive completed weeks at 70+, plus the running week once it's there. */
export function weekStreak(history: WeekScore[], current: WeekScore): number {
  let n = 0;
  for (let i = history.length - 1; i >= 0 && history[i]!.score >= STREAK_MIN; i--) n++;
  return n + (current.score >= STREAK_MIN ? 1 : 0);
}

/** Consecutive "No spend" days ending today (or yesterday if today isn't marked yet). A spend breaks it. */
export function noSpendStreak(f: DayFacts, today: ISODate): number {
  const ok = (d: ISODate) => f.noSpend.has(d) && (f.spend.get(d) ?? 0) <= 0;
  let d = ok(today) ? today : addDays(today, -1);
  let n = 0;
  while (ok(d) && n < 3650) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** Consecutive logged days ending today (or yesterday). */
export function logStreak(f: DayFacts, today: ISODate): number {
  let d = isLogged(f, today) ? today : addDays(today, -1);
  let n = 0;
  while (isLogged(f, d) && d >= f.since && n < 3650) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** Longest run of consecutive days under the daily budget, ending on or before `today`. */
export function underStreakBest(f: DayFacts, today: ISODate): number {
  let best = 0;
  let cur = 0;
  for (const d of eachDay(f.since, addDays(today, -1))) {
    cur = underBudget(f, d) && isLogged(f, d) ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return best;
}

/** Heatmap level 0..4 for a day: 0 = no spend, then ≤½, ≤1×, ≤2×, >2× the daily budget. */
export function heatLevel(spend: Cents, budget: Cents): 0 | 1 | 2 | 3 | 4 {
  if (spend <= 0) return 0;
  if (budget <= 0) return 3;
  const r = spend / budget;
  return r <= 0.5 ? 1 : r <= 1 ? 2 : r <= 2 ? 3 : 4;
}

/** `weeks` full weeks ending with the current one, Monday first: [week][day]. */
export function heatGrid(f: DayFacts, today: ISODate, weeks = 15): { date: ISODate; level: 0 | 1 | 2 | 3 | 4; future: boolean; noSpend: boolean }[][] {
  const first = addDays(weekStart(today), -(weeks - 1) * 7);
  const grid = [];
  for (let w = 0; w < weeks; w++) {
    const row = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(first, w * 7 + i);
      row.push({ date, level: heatLevel(f.spend.get(date) ?? 0, f.budgetFor(date)), future: date > today, noSpend: f.noSpend.has(date) });
    }
    grid.push(row);
  }
  return grid;
}
