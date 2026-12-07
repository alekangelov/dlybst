import type { MilestoneInput } from './milestones';

export const insightsFixture: MilestoneInput = {
  currency: 'EUR', savings: 300000, monthlyNeeds: 200000, netWorth: 500000, rates: [0.1, 0.24],
  cleanPeriods: 1, bestWeekStreak: 3, bestUnderStreak: 12, noSpendDays: 4, bestNoSpendStreak: 2, bestLogStreak: 20,
  peakDebt: 400000, debtNow: 100000, wishesSkipped: 1, savedByWaiting: 5000, goalsDone: 0,
};
