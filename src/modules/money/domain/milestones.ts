import { Money, type Cents } from './money';

export type MilestoneGroup = 'savings' | 'worth' | 'habits' | 'discipline';

export interface Milestone {
  id: string;
  group: MilestoneGroup;
  title: string;
  detail: string;
  unlocked: boolean;
  /** 0..1 towards unlocking. */
  progress: number;
  /** When it was first seen unlocked (ms), from the celebrated list. */
  at?: number;
}

export interface MilestoneInput {
  currency: string;
  savings: Cents;
  /** Average monthly spend on needs: the emergency-fund yardstick. */
  monthlyNeeds: Cents;
  netWorth: Cents;
  /** Savings rate of each completed period. */
  rates: number[];
  /** Completed periods where total spend stayed within total budget. */
  cleanPeriods: number;
  bestWeekStreak: number;
  bestUnderStreak: number;
  noSpendDays: number;
  bestNoSpendStreak: number;
  bestLogStreak: number;
  /** Debt ever recorded (most negative debt balance, as a positive number). */
  peakDebt: Cents;
  debtNow: Cents;
  wishesSkipped: number;
  savedByWaiting: Cents;
  goalsDone: number;
}

const clamp = (x: number) => Math.max(0, Math.min(1, x));

export function evaluateMilestones(i: MilestoneInput): Milestone[] {
  const m: Milestone[] = [];
  const add = (id: string, group: MilestoneGroup, title: string, detail: string, progress: number) =>
    m.push({ id, group, title, detail, progress: clamp(progress), unlocked: progress >= 1 });
  const fmt = (c: Cents) => Money.format(c, i.currency, { whole: 'always' });

  for (const k of [1000, 5000, 10000, 25000, 50000, 100000]) {
    const c = k * 100;
    add(`saved-${k}`, 'savings', k === 1000 ? `First ${fmt(c)} saved` : `${fmt(c)} saved`, `Savings accounts reach ${fmt(c)}`, i.savings / c);
  }
  if (i.monthlyNeeds > 0) {
    add('ef-1', 'savings', 'One month buffer', '1 month of needs in savings', i.savings / i.monthlyNeeds);
    add('ef-3', 'savings', 'Emergency fund', '3 months of needs in savings', i.savings / (3 * i.monthlyNeeds));
    add('ef-6', 'savings', 'Bulletproof', '6 months of needs in savings', i.savings / (6 * i.monthlyNeeds));
  }
  for (const k of [10000, 25000, 50000, 100000, 250000, 500000, 1000000]) {
    const c = k * 100;
    add(`nw-${k}`, 'worth', `Net worth ${Money.format(c, i.currency, { compact: true })}`, `Everything you own minus what you owe`, i.netWorth / c);
  }
  if (i.peakDebt > 0) add('debt-free', 'worth', 'Debt free', `Paid off ${fmt(i.peakDebt)} of debt`, 1 - i.debtNow / i.peakDebt);

  const bestRate = Math.max(0, ...i.rates);
  for (const r of [10, 20, 30, 50]) add(`rate-${r}`, 'discipline', `Saved ${r}%`, `A month with a ${r}% savings rate`, bestRate / (r / 100));
  add('clean-1', 'discipline', 'Clean month', 'A whole month within budget', i.cleanPeriods);
  add('clean-6', 'discipline', 'Half a year clean', '6 months within budget', i.cleanPeriods / 6);
  add('under-30', 'discipline', '30 days on budget', '30 days in a row under the daily budget', i.bestUnderStreak / 30);
  add('wish-1', 'discipline', 'Slept on it', 'Skip an impulse buy after the cool-off', i.wishesSkipped);
  add('wish-500', 'discipline', `${fmt(50000)} not spent`, 'Saved by waiting on the wishlist', i.savedByWaiting / 50000);
  add('goal-1', 'savings', 'Goal reached', 'Finish a savings goal', i.goalsDone);

  for (const w of [4, 12, 26, 52]) add(`streak-${w}`, 'habits', `${w}-week streak`, `${w} weeks in a row scoring 70+`, i.bestWeekStreak / w);
  add('log-30', 'habits', 'Every day for a month', '30 days logged in a row', i.bestLogStreak / 30);
  add('nospend-7', 'habits', 'No-spend week', '7 no-spend days in a row', i.bestNoSpendStreak / 7);
  add('nospend-50', 'habits', '50 no-spend days', 'Days you spent nothing', i.noSpendDays / 50);
  return m;
}

/** Unlocked newest first, then locked by progress. */
export function sortMilestones(ms: Milestone[]): Milestone[] {
  return [...ms].sort((a, b) => {
    if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
    if (a.unlocked) return (b.at ?? 0) - (a.at ?? 0);
    return b.progress - a.progress;
  });
}
