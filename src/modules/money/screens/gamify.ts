import { useEffect, useMemo } from 'react';
import { totals } from '../domain/budget';
import { addDays, eachDay, type ISODate, shiftPeriod } from '../domain/dates';
import { isLogged, logStreak, noSpendStreak, scoreHistory, scoreWeek, underStreakBest, weekStreak, type WeekScore } from '../domain/habits';
import { summarize } from '../domain/insights';
import { inRange, spendByCategory } from '../domain/ledger';
import { evaluateMilestones, type Milestone, sortMilestones } from '../domain/milestones';
import { goalProgress } from '../domain/goals';
import { wishStats } from '../domain/wishlist';
import { repo } from '../store';
import { debtStats, type Model } from './model';

export interface Gamify {
  week: WeekScore;
  history: WeekScore[];
  streak: number;
  noSpend: number;
  logStreak: number;
  milestones: Milestone[];
}

function bestRun(days: ISODate[], ok: (d: ISODate) => boolean): number {
  let best = 0;
  let cur = 0;
  for (const d of days) {
    cur = ok(d) ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return best;
}

export function goalCurrent(m: Model, g: Model['goals'][number]): number {
  return g.accountId ? (m.balances.get(g.accountId) ?? 0) : (g.saved ?? 0);
}

export function computeGamify(m: Model): Gamify {
  const f = m.facts;
  const week = scoreWeek(f, m.today, m.today);
  const history = scoreHistory(f, m.today);
  const streak = weekStreak(history, week);
  let bestWeek = 0;
  let run = 0;
  for (const w of [...history, week]) {
    run = w.score >= 70 ? run + 1 : 0;
    bestWeek = Math.max(bestWeek, run);
  }

  // Completed periods since budgeting started (max 24).
  const done: ReturnType<typeof summarize>[] = [];
  let clean = 0;
  let p = shiftPeriod(m.period, -1, m.startDay);
  for (let i = 0; i < 24 && p.end >= m.settings.startedOn; i++) {
    const sum = summarize(m.transactions, m.catIndex, p);
    if (sum.income > 0 || sum.spend > 0) done.push(sum);
    const t = totals(m.rowsFor(p).filter((r) => r.cat.group === 'needs' || r.cat.group === 'wants'));
    if (t.limit > 0 && sum.spend > 0 && sum.spend <= t.available) clean++;
    p = shiftPeriod(p, -1, m.startDay);
  }
  // Monthly needs: average of the last three completed periods, else the needs budget.
  const needsIds = new Set(m.categories.filter((c) => c.group === 'needs').map((c) => c.id));
  const needsSpend = done.slice(0, 3).map((s) => {
    const by = spendByCategory(inRange(m.transactions, s.period.start, s.period.end), m.catIndex);
    let n = 0;
    for (const [id, v] of by) if (needsIds.has(id)) n += v;
    return n;
  });
  const monthlyNeeds = needsSpend.length ? Math.round(needsSpend.reduce((a, b) => a + b, 0) / needsSpend.length) : totals(m.rows.filter((r) => r.cat.group === 'needs')).limit;

  const allDays = eachDay(f.since, m.today);
  const savings = m.activeAccounts.filter((a) => a.kind === 'savings').reduce((s, a) => s + (m.balances.get(a.id) ?? 0), 0);
  const debt = debtStats(m);
  const ws = wishStats(m.wishes);
  const goalsDone = m.goals.filter((g) => g.doneAt || goalProgress(goalCurrent(m, g), g.target, m.today).done).length;

  const ms = evaluateMilestones({
    currency: m.currency,
    savings,
    monthlyNeeds,
    netWorth: m.netWorth.net,
    rates: done.map((s) => s.rate ?? 0),
    cleanPeriods: clean,
    bestWeekStreak: bestWeek,
    bestUnderStreak: underStreakBest(f, m.today),
    noSpendDays: [...f.noSpend].filter((d) => (f.spend.get(d) ?? 0) <= 0).length,
    bestNoSpendStreak: bestRun(allDays, (d) => f.noSpend.has(d) && (f.spend.get(d) ?? 0) <= 0),
    bestLogStreak: bestRun(allDays, (d) => isLogged(f, d)),
    peakDebt: debt.peak,
    debtNow: debt.now,
    wishesSkipped: ws.skipped,
    savedByWaiting: ws.savedByWaiting,
    goalsDone,
  });
  const at = new Map((m.settings.celebrated ?? []).map((c) => [c.id, c.at]));
  const milestones = sortMilestones(ms.map((x) => (at.has(x.id) ? { ...x, at: at.get(x.id)! } : x)));
  return { week, history, streak, noSpend: noSpendStreak(f, m.today), logStreak: logStreak(f, m.today), milestones };
}

export function useGamify(m: Model): Gamify {
  return useMemo(() => computeGamify(m), [m]);
}

/** Newly unlocked milestones not yet celebrated. First run marks everything silently. */
export function useNewUnlocks(m: Model | undefined, g: Gamify | undefined): Milestone[] {
  const fresh = useMemo(() => {
    if (!m || !g || !m.settings.celebrated) return [];
    const seen = new Set(m.settings.celebrated.map((c) => c.id));
    return g.milestones.filter((x) => x.unlocked && !seen.has(x.id));
  }, [m, g]);
  useEffect(() => {
    if (m && g && !m.settings.celebrated && m.settings.onboarded) {
      void repo.celebrate(g.milestones.filter((x) => x.unlocked).map((x) => x.id));
    }
  }, [m, g]);
  return fresh;
}

export const yesterday = (d: ISODate) => addDays(d, -1);
