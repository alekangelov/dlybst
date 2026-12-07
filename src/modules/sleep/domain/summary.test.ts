import { describe, expect, test } from 'vitest';
import { addDays } from '../../../core/dates';
import { night, series } from './fixtures';
import { dailyMetrics, sleepSplit } from './metrics';
import { summarize, weekScore } from './summary';
import { fmtClock } from './time';

const S = { targetMin: 480, latencyMin: 15 };
const today = '2026-12-10'; // Thursday

describe('summarize', () => {
  test('empty history', () => {
    const s = summarize([], [], S, today);
    expect(s.last).toBeUndefined();
    expect(s.debt).toBe(0);
    expect(s.sigma).toBeUndefined();
    expect(fmtClock(s.usual.bed)).toBe('23:00');
    expect(fmtClock(s.bedBy)).toBe('22:45');
    expect(s.week).toBeUndefined();
    expect(s.total).toBe(0);
    expect(s.last14).toHaveLength(14);
    expect(s.milestones.every((m) => !m.unlocked)).toBe(true);
  });
  test('regular sleeper', () => {
    const s = summarize(series(today, 30, '23:00', '07:00'), [], S, today);
    expect(s.lastMin).toBe(480);
    expect(s.debt).toBe(0);
    expect(s.sigma).toBeCloseTo(0, 6);
    expect(s.avg7).toBe(480);
    expect(s.logStreak.current).toBe(30);
    expect(s.week).toEqual({ score: 100, label: 'Rested' });
    const ids = s.milestones.filter((m) => m.unlocked).map((m) => m.id);
    expect(ids).toEqual(['first', 'target7', 'logged30', 'steady7', 'steady21', 'debtfree']);
  });
  test('last night not logged yet', () => {
    const s = summarize(series(addDays(today, -1), 5, '23:00', '07:00'), [], S, today);
    expect(s.last).toBeUndefined();
    expect(s.logStreak.current).toBe(5);
  });
  test('milestone progress is partial', () => {
    const s = summarize(series(today, 3, '23:00', '07:00'), [], S, today);
    expect(s.milestones.find((m) => m.id === 'target7')!.progress).toBeCloseTo(3 / 7, 6);
    expect(s.milestones.find((m) => m.id === 'logged30')!.progress).toBeCloseTo(0.1, 6);
  });
});

describe('weekScore', () => {
  test('missed nights count against the share, today does not until logged', () => {
    // Mon..Wed elapsed (today Thu not logged): 2 of 3 on target, steady.
    const ns = [night('2026-12-07', '23:00', '07:00'), night('2026-12-08', '23:00', '07:00')];
    expect(weekScore(ns, S, today)).toEqual({ score: Math.round(100 * (0.6 * (2 / 3) + 0.4)), label: 'Rested' });
  });
  test('short nights', () => {
    const ns = series(today, 4, '02:00', '07:00');
    expect(weekScore(ns, S, today)).toEqual({ score: 40, label: 'Uneven week' });
  });
  test('short and irregular', () => {
    const ns = [night('2026-12-07', '02:00', '07:00'), night('2026-12-08', '22:00', '04:00'), night('2026-12-09', '04:00', '10:00'), night(today, '01:00', '05:00')];
    expect(weekScore(ns, S, today)!.label).toBe('Short week');
  });
  test('Monday morning uses the 14-day consistency', () => {
    const ns = series('2026-12-14', 5, '23:00', '07:00');
    expect(weekScore(ns, S, '2026-12-14')).toEqual({ score: 100, label: 'Rested' });
  });
});

describe('metrics', () => {
  test('daily hours keyed by wake date, quality only when given', () => {
    const ns = [night('2026-12-08', '23:00', '06:30', 4), night('2026-12-09', '23:00', '07:00'), night('2026-12-01', '23:00', '07:00')];
    const m = dailyMetrics(ns, '2026-12-05', '2026-12-10');
    expect([...m.keys()].sort()).toEqual(['2026-12-08', '2026-12-09']);
    expect(m.get('2026-12-08')).toEqual({ sleep: 7.5, quality: 4 });
    expect(m.get('2026-12-09')).toEqual({ sleep: 8 });
  });
  test('split label rounds to the half hour', () => {
    expect(sleepSplit(6.6)).toEqual(['after nights under 6.5 h', 'after 6.5 h or more']);
    expect(sleepSplit(7.1)).toEqual(['after nights under 7 h', 'after 7 h or more']);
  });
});
