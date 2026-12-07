import { describe, expect, test } from 'vitest';
import { addDays } from '../../../core/dates';
import { nap, night, series } from './fixtures';
import {
  avgDuration, consistency, debtFreeRun, durationMin, inWindow, isFreeNight, logRun, midpointMin, nightly, onTarget, runs, sleepDebt, socialJetlag, steadyAt,
  steadyRun, targetBedtime, targetRun, usualTimes, validDuration,
} from './sleep';
import { fmtClock, parseClock } from './time';

const today = '2026-12-07'; // a Monday
const T = 480;

describe('duration and midpoint', () => {
  test('across midnight', () => {
    const n = night(today, '23:00', '07:00');
    expect(durationMin(n)).toBe(480);
    expect(fmtClock(midpointMin(n))).toBe('03:00');
  });
  test('bed after midnight', () => {
    const n = night(today, '00:30', '07:00');
    expect(durationMin(n)).toBe(390);
    expect(fmtClock(midpointMin(n))).toBe('03:45');
  });
  test('midpoint before midnight', () => {
    expect(fmtClock(midpointMin(night(today, '20:00', '03:00')))).toBe('23:30');
  });
  test('valid durations', () => {
    expect(validDuration(0)).toBe(false);
    expect(validDuration(480)).toBe(true);
    expect(validDuration(21 * 60)).toBe(false);
  });
  test('on target allows 15 min slack', () => {
    expect(onTarget(night(today, '23:15', '07:00'), T)).toBe(true);
    expect(onTarget(night(today, '23:16', '07:00'), T)).toBe(false);
  });
});

describe('windows', () => {
  test('inWindow includes today and 13 days back, sorted', () => {
    const ns = [night(today, '23:00', '07:00'), night(addDays(today, -13), '23:00', '07:00'), night(addDays(today, -14), '23:00', '07:00')];
    expect(inWindow(ns, today, 14).map((n) => n.date)).toEqual([addDays(today, -13), today]);
  });
  test('nightly fills gaps with undefined', () => {
    const r = nightly([night(today, '23:00', '06:00')], today, 3);
    expect(r).toEqual([{ date: addDays(today, -2), min: undefined }, { date: addDays(today, -1), min: undefined }, { date: today, min: 420 }]);
  });
  test('average duration', () => {
    const ns = [night(today, '23:00', '07:00'), night(addDays(today, -1), '23:00', '06:00'), night(addDays(today, -10), '23:00', '03:00')];
    expect(avgDuration(ns, today, 7)).toBe(450);
    expect(avgDuration(ns, today, 30)).toBe(380);
    expect(avgDuration([], today, 7)).toBeUndefined();
  });
});

describe('sleep debt', () => {
  test('empty is zero', () => {
    expect(sleepDebt([], [], T, today)).toBe(0);
  });
  test('short nights add up', () => {
    expect(sleepDebt(series(today, 3, '00:00', '07:00'), [], T, today)).toBe(180);
  });
  test('surplus repays at most 1 h a night', () => {
    const ns = [night(addDays(today, -2), '01:00', '07:00'), night(addDays(today, -1), '21:00', '09:00'), night(today, '23:00', '07:00')];
    // −120, then +240 surplus capped to 60 → 60 left, then on target.
    expect(sleepDebt(ns, [], T, today)).toBe(60);
  });
  test('never below zero: surplus first does not bank credit', () => {
    const ns = [night(addDays(today, -1), '21:00', '09:00'), night(today, '00:00', '07:00')];
    expect(sleepDebt(ns, [], T, today)).toBe(60);
  });
  test('naps count towards that day', () => {
    expect(sleepDebt([night(today, '00:00', '07:00')], [nap(today, 30), nap(today, 10)], T, today)).toBe(20);
  });
  test('naps on days without a night are ignored', () => {
    expect(sleepDebt([night(today, '00:00', '07:00')], [nap(addDays(today, -1), 60)], T, today)).toBe(60);
  });
  test('only the last 14 days count', () => {
    const old = series(addDays(today, -14), 10, '03:00', '07:00');
    expect(sleepDebt(old, [], T, today)).toBe(0);
  });
});

describe('consistency', () => {
  test('needs 3 nights', () => {
    expect(consistency(series(today, 2, '23:00', '07:00'), today)).toBeUndefined();
  });
  test('identical nights have σ 0', () => {
    expect(consistency(series(today, 5, '23:00', '07:00'), today)).toBeCloseTo(0, 6);
  });
  test('midpoints either side of midnight are close, not 12 h apart', () => {
    // Midpoints 23:50 and 00:10 alternate → σ 10 min.
    const ns = [night(addDays(today, -3), '20:50', '02:50'), night(addDays(today, -2), '21:10', '03:10'), night(addDays(today, -1), '20:50', '02:50'), night(today, '21:10', '03:10')];
    expect(consistency(ns, today)).toBeCloseTo(10, 6);
  });
});

describe('usual times and bedtime', () => {
  test('defaults without history', () => {
    expect(usualTimes([])).toEqual({ bed: 1380, wake: 420, fromHistory: false });
  });
  test('median of recent nights, across midnight', () => {
    const ns = [night(addDays(today, -2), '23:30', '07:00'), night(addDays(today, -1), '00:30', '07:30'), night(today, '23:50', '06:50')];
    const u = usualTimes(ns);
    expect(fmtClock(u.bed)).toBe('23:50');
    expect(fmtClock(u.wake)).toBe('07:00');
    expect(u.fromHistory).toBe(true);
  });
  test('fragments and thin history keep the defaults', () => {
    // A 2 h "Woke up" at 01:40 must not move tonight's bedtime to 18:00.
    expect(usualTimes([night(today, '23:00', '01:40')]).fromHistory).toBe(false);
    expect(usualTimes([night(addDays(today, -1), '23:10', '06:50'), night(today, '23:00', '01:40')]).fromHistory).toBe(false);
    const ns = [night(addDays(today, -3), '23:00', '07:00'), night(addDays(today, -2), '23:00', '07:00'), night(addDays(today, -1), '23:00', '07:00'), night(today, '23:00', '01:40')];
    expect(fmtClock(usualTimes(ns).wake)).toBe('07:00');
  });
  test('only the last 14 nights', () => {
    const ns = [...series(addDays(today, -20), 10, '21:00', '05:00'), ...series(today, 14, '23:00', '07:00')];
    expect(fmtClock(usualTimes(ns).bed)).toBe('23:00');
  });
  test('tonight: wake − target − latency, wrapping past midnight', () => {
    expect(fmtClock(targetBedtime(parseClock('07:00')!, 480, 15))).toBe('22:45');
    expect(fmtClock(targetBedtime(parseClock('05:00')!, 540, 30))).toBe('19:30');
    expect(fmtClock(targetBedtime(parseClock('10:00')!, 480, 15))).toBe('01:45');
  });
});

describe('social jetlag', () => {
  test('free nights are those waking Sat/Sun', () => {
    expect(isFreeNight({ date: '2026-12-05' })).toBe(true); // Sat
    expect(isFreeNight({ date: '2026-12-06' })).toBe(true); // Sun
    expect(isFreeNight({ date: '2026-12-04' })).toBe(false); // Fri
  });
  test('difference of midpoints', () => {
    const work = ['2026-12-01', '2026-12-02', '2026-12-03'].map((d) => night(d, '23:00', '07:00')); // mid 03:00
    const free = ['2026-12-05', '2026-12-06'].map((d) => night(d, '01:00', '09:00')); // mid 05:00
    expect(socialJetlag([...work, ...free])).toBeCloseTo(120, 6);
  });
  test('across midnight', () => {
    const work = ['2026-12-01', '2026-12-02'].map((d) => night(d, '20:50', '02:50')); // 23:50
    const free = ['2026-12-05', '2026-12-06'].map((d) => night(d, '21:10', '03:10')); // 00:10
    expect(socialJetlag([...work, ...free])).toBeCloseTo(20, 6);
  });
  test('needs two of each', () => {
    expect(socialJetlag([night('2026-12-05', '01:00', '09:00'), night('2026-12-01', '23:00', '07:00'), night('2026-12-02', '23:00', '07:00')])).toBeUndefined();
  });
});

describe('streaks', () => {
  test('log run counts consecutive dates and keeps current until yesterday', () => {
    const ns = [...series(addDays(today, -10), 3, '23:00', '07:00'), ...series(addDays(today, -1), 4, '23:00', '07:00')];
    expect(logRun(ns, today)).toEqual({ current: 4, best: 4 });
    expect(logRun(ns, addDays(today, 1))).toEqual({ current: 0, best: 4 });
  });
  test('empty', () => {
    expect(runs([], today, () => true)).toEqual({ current: 0, best: 0 });
  });
  test('target run breaks on a short night', () => {
    const ns = [...series(addDays(today, -1), 5, '23:00', '07:00'), night(today, '02:00', '07:00')];
    expect(targetRun(ns, T, today)).toEqual({ current: 0, best: 5 });
  });
  test('a gap breaks a run', () => {
    const ns = [night(addDays(today, -3), '23:00', '07:00'), night(addDays(today, -1), '23:00', '07:00'), night(today, '23:00', '07:00')];
    expect(targetRun(ns, T, today)).toEqual({ current: 2, best: 2 });
  });
  test('steady nights need 3 nights of history and a midpoint within 30 min', () => {
    const ns = [...series(addDays(today, -1), 6, '23:00', '07:00'), night(today, '01:00', '09:00')];
    expect(steadyAt(ns, addDays(today, -4))).toBe(true);
    expect(steadyAt(ns, addDays(today, -5))).toBe(false); // second night: too little history
    expect(steadyAt(ns, today)).toBe(false); // 2 h late
    expect(steadyRun(ns, today)).toEqual({ current: 0, best: 4 });
  });
  test('debt-free run', () => {
    const ns = series(today, 8, '23:00', '07:00');
    expect(debtFreeRun(ns, [], T, today)).toEqual({ current: 8, best: 8 });
    const short = [...series(addDays(today, -1), 7, '01:00', '07:00'), night(today, '23:00', '07:00')];
    expect(debtFreeRun(short, [], T, today).best).toBe(0);
  });
});
