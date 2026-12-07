import { expect, test } from 'vitest';
import { goalProgress, monthlyPace } from './goals';
import { evaluateMilestones } from './milestones';
import { isReady, newWish, readyIn, wishStats } from './wishlist';
import { insightsFixture } from './insights.fixture';

test('goal progress with deadline and pace', () => {
  const g = goalProgress(300000, 600000, '2026-12-07', '2027-12-07', 50000);
  expect(g).toMatchObject({ pct: 0.5, left: 300000, done: false, eta: '2027-06-07', onPace: true });
  expect(g.perMonth).toBe(25000);
  expect(goalProgress(700000, 600000, '2026-12-07').done).toBe(true);
  expect(monthlyPace([{ date: '2026-09-01', value: 0 }, { date: '2026-12-01', value: 91 * 1000 }])).toBe(30400);
});

test('wishlist cool-off', () => {
  const w = newWish('w', 'Headphones', -29900, 0);
  expect(w.amount).toBe(29900);
  expect(isReady(w, 47 * 3600e3)).toBe(false);
  expect(readyIn(w, 10 * 3600e3)).toBe('Ready in 38h');
  expect(isReady(w, 48 * 3600e3)).toBe(true);
  expect(wishStats([{ ...w, status: 'skipped' }, { ...w, status: 'bought' }, w])).toEqual({ savedByWaiting: 29900, skipped: 1, bought: 1, waiting: 1 });
});

test('milestones', () => {
  const ms = evaluateMilestones(insightsFixture);
  const get = (id: string) => ms.find((m) => m.id === id)!;
  expect(get('saved-1000').unlocked).toBe(true);
  expect(get('ef-3').progress).toBeCloseTo(0.5);
  expect(get('debt-free').progress).toBeCloseTo(0.75);
  expect(get('rate-20').unlocked).toBe(true);
  expect(get('rate-30').unlocked).toBe(false);
  expect(get('wish-1').unlocked).toBe(true);
  expect(ms.every((m) => m.progress >= 0 && m.progress <= 1)).toBe(true);
});
