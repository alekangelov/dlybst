import { daysBetween, eachDay, weekStart } from '../../../core/dates';
import { yearsAgo } from './stats';
import type { Entry, ISODate } from './types';

export interface WeekScore {
  score: number;
  label: string;
  written: number;
  elapsed: number;
}

/**
 * Days written this week over days elapsed (Monday first). Today only counts once it's written,
 * so Monday morning isn't a zero. Undefined before anything counts (no entries, or Monday before writing).
 */
export function weekScore(written: ReadonlySet<ISODate>, today: ISODate): WeekScore | undefined {
  if (!written.size) return undefined;
  const past = eachDay(weekStart(today), today).filter((d) => d < today);
  const n = past.filter((d) => written.has(d)).length + (written.has(today) ? 1 : 0);
  const elapsed = past.length + (written.has(today) ? 1 : 0);
  if (!elapsed) return undefined;
  const score = Math.round((n / elapsed) * 100);
  return { score, label: weekLabel(score), written: n, elapsed };
}

export function weekLabel(score: number): string {
  if (score >= 100) return 'Every day';
  if (score >= 70) return 'Most days';
  if (score >= 40) return 'Some days';
  if (score > 0) return 'A few lines';
  return 'Quiet week';
}

export interface Milestone {
  id: string;
  title: string;
  detail: string;
  unlocked: boolean;
  /** 0..1 */
  progress: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** True once some entry has another entry exactly a year before it (an "on this day" moment). */
export function hasYearEcho(written: ReadonlySet<ISODate>, today: ISODate): boolean {
  for (const d of written) if (d <= today && written.has(yearsAgo(d, 1))) return true;
  return false;
}

export function milestones(entries: readonly Entry[], best: number, today: ISODate): Milestone[] {
  const written = new Set(entries.map((e) => e.date));
  const count = entries.filter((e) => e.date <= today).length;
  const streak = (days: number, title: string): Milestone => ({
    id: `streak${days}`,
    title,
    detail: `Write ${days} days in a row`,
    unlocked: best >= days,
    progress: clamp01(best / days),
  });
  const total = (n: number, title: string): Milestone => ({
    id: `entries${n}`,
    title,
    detail: `${n} entries`,
    unlocked: count >= n,
    progress: clamp01(count / n),
  });
  const first = [...written].filter((d) => d <= today).sort()[0];
  const echo = hasYearEcho(written, today);
  return [
    streak(7, 'A week of lines'),
    streak(30, 'A month of lines'),
    streak(100, '100-day streak'),
    total(50, '50 entries'),
    total(365, 'A year of entries'),
    {
      id: 'onThisDay',
      title: 'On this day',
      detail: 'Read what you wrote a year ago',
      unlocked: echo,
      progress: echo ? 1 : first ? clamp01(daysBetween(first, today) / 365) : 0,
    },
  ];
}

export interface CardCopy {
  /** Today's line (when written) or the prompt. */
  hero: string;
  sub: string;
  written: boolean;
}

/** Today card wording. */
export function cardCopy(o: { todayEntry?: Entry; streak: number; prompt?: string }): CardCopy {
  const e = o.todayEntry;
  const streak = o.streak >= 2 ? `${o.streak}-day streak` : undefined;
  if (e) {
    const sub = [e.mood !== undefined && `Mood ${e.mood}`, streak].filter(Boolean).join(' · ');
    return { hero: e.text ? `“${e.text}”` : 'Mood logged', sub: sub || 'Written today', written: true };
  }
  return {
    hero: o.prompt ?? 'Write one line',
    sub: o.streak >= 1 ? `${o.streak}-day streak — keep it` : 'One line is enough',
    written: false,
  };
}
