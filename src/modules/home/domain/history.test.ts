import { describe, expect, test } from 'vitest';
import { fromISO, type ISODate } from '../../../core/dates';
import { bestStreak, choresDaily, cleanMonths, cleanStreak, doneByDay, entryLabel, donePerWeek, firstLogDay, milestones, onTimeRate, overdueDays, sinceDay, weekLabel, weekScore } from './history';
import type { Item, LogEntry } from './types';

const T = '2026-12-07'; // a Monday
const ms = (d: ISODate) => fromISO(d).getTime() + 12 * 3600e3;
let n = 0;
const item = (p: Partial<Item> = {}): Item => ({ id: `i${n++}`, name: 'Thing', kind: 'chore', nextDate: '2027-01-01', active: true, createdAt: ms('2026-11-01'), ...p });
const entry = (due: ISODate, date: ISODate, p: Partial<LogEntry> = {}): LogEntry => ({ id: `e${n++}`, itemId: 'x', date, due, action: 'done', createdAt: ms(date), ...p });

describe('since', () => {
  test('earliest item or log day; empty', () => {
    expect(sinceDay([], [])).toBeUndefined();
    expect(sinceDay([item()], [entry('2026-10-20', '2026-10-21')])).toBe('2026-10-21');
    expect(sinceDay([item()], [])).toBe('2026-11-01');
    expect(firstLogDay([entry('2026-11-05', '2026-11-05'), entry('2026-11-02', '2026-11-03')])).toBe('2026-11-03');
    expect(firstLogDay([])).toBeUndefined();
  });
});

describe('overdue days', () => {
  test('a late entry marks the days between due and done', () => {
    expect([...overdueDays([], [entry('2026-12-01', '2026-12-04')], T)].sort()).toEqual(['2026-12-02', '2026-12-03']);
  });
  test('done the day after due marks nothing (end-of-day view)', () => {
    expect(overdueDays([], [entry('2026-12-01', '2026-12-02')], T).size).toBe(0);
    expect(overdueDays([], [entry('2026-12-01', '2026-11-28')], T).size).toBe(0);
  });
  test('an open overdue item marks up to today; inactive ones do not', () => {
    expect([...overdueDays([item({ nextDate: '2026-12-05' })], [], T)].sort()).toEqual(['2026-12-06', '2026-12-07']);
    expect(overdueDays([item({ nextDate: '2026-12-05', active: false })], [], T).size).toBe(0);
    expect(overdueDays([item({ nextDate: T })], [], T).size).toBe(0);
  });
});

describe('streaks', () => {
  test('empty is 0', () => {
    expect(cleanStreak([], [], T)).toBe(0);
    expect(bestStreak([], [], T)).toBe(0);
  });
  test('counts from the first tracked day', () => {
    expect(cleanStreak([item({ createdAt: ms('2026-12-01') })], [], T)).toBe(7);
  });
  test('broken by a late entry, best remembers', () => {
    const items = [item({ createdAt: ms('2026-11-01') })];
    const log = [entry('2026-11-20', '2026-11-23')]; // 21, 22 overdue
    expect(cleanStreak(items, log, T)).toBe(15); // Nov 23 … Dec 7
    expect(bestStreak(items, log, T)).toBe(20); // Nov 1 … 20
  });
  test('something overdue now resets it to 0', () => {
    expect(cleanStreak([item({ nextDate: '2026-12-06', createdAt: ms('2026-11-01') })], [], T)).toBe(0);
  });
  test('item created today (midnight just passed)', () => {
    expect(cleanStreak([item({ createdAt: fromISO(T).getTime() + 1000 })], [], T)).toBe(1);
  });
});

describe('rates and counts', () => {
  test('on-time rate skips skips', () => {
    const log = [entry('2026-12-01', '2026-12-01'), entry('2026-12-01', '2026-12-03'), entry('2026-12-01', '2026-11-30'), entry('2026-12-02', '2026-12-05', { action: 'skip' })];
    expect(onTimeRate(log)).toEqual({ onTime: 2, total: 3, rate: 2 / 3 });
    expect(onTimeRate(log, '2026-12-02')).toEqual({ onTime: 0, total: 1, rate: 0 });
    expect(onTimeRate([])).toEqual({ onTime: 0, total: 0 });
  });
  test('done by day and per week', () => {
    const log = [entry('2026-12-07', T), entry('2026-12-07', T), entry('2026-12-01', '2026-12-01'), entry('2026-11-20', '2026-11-20', { action: 'skip' }), entry('2026-12-08', '2026-12-08')];
    expect(doneByDay(log).get(T)).toBe(2);
    expect(doneByDay(log).has('2026-11-20')).toBe(false);
    const w = donePerWeek(log, T, 3);
    expect(w).toEqual([
      { start: '2026-11-23', done: 0 },
      { start: '2026-11-30', done: 1 },
      { start: '2026-12-07', done: 2 },
    ]);
  });
});

describe('week score', () => {
  const thu = '2026-12-10';
  test('nothing due is a quiet 100', () => {
    expect(weekScore([], [], thu)).toEqual({ score: 100, label: 'Quiet week', onTime: 0, total: 0 });
  });
  test('on-time share of this week, open overdue counts against', () => {
    const log = [entry('2026-12-07', '2026-12-07'), entry('2026-12-08', '2026-12-09'), entry('2026-12-06', '2026-12-07'), entry('2026-12-09', '2026-12-09', { action: 'skip' })];
    const items = [item({ nextDate: '2026-12-09' }), item({ nextDate: thu })];
    // due this week: Dec 7 (on time), Dec 8 (late); + 1 open overdue. Last week's and skips left out; today's open item pending.
    expect(weekScore(items, log, thu)).toMatchObject({ score: 33, onTime: 1, total: 3, label: 'Falling behind' });
  });
  test('labels', () => {
    expect(weekLabel(95, 4)).toBe('Tidy week');
    expect(weekLabel(75, 4)).toBe('Mostly on top');
    expect(weekLabel(50, 4)).toBe('Catching up');
    expect(weekLabel(10, 4)).toBe('Falling behind');
  });
});

describe('clean months and milestones', () => {
  test('a fully tracked clean month counts; partial first month does not', () => {
    const items = [item({ createdAt: ms('2026-09-15') })];
    const log = [entry('2026-10-03', '2026-10-03'), entry('2026-10-10', '2026-10-09'), entry('2026-10-20', '2026-10-20'), entry('2026-09-20', '2026-09-20')];
    expect(cleanMonths(items, log, T)).toEqual(['2026-10-01']);
    // A late one in October spoils it.
    expect(cleanMonths(items, [...log, entry('2026-10-25', '2026-10-28')], T)).toEqual([]);
    // The current month never counts yet.
    expect(cleanMonths([item({ createdAt: ms('2026-12-01') })], [entry(T, T), entry(T, T), entry(T, T)], T)).toEqual([]);
  });
  test('milestones', () => {
    const admin = item({ id: 'adm', kind: 'admin', createdAt: ms('2026-09-01') });
    const log: LogEntry[] = [];
    for (let i = 0; i < 12; i++) log.push(entry('2026-11-01', '2026-11-01'));
    log.push(entry('2026-11-10', '2026-11-02', { itemId: 'adm' }));
    const ms1 = Object.fromEntries(milestones([admin], log, T).map((m) => [m.id, m]));
    expect(ms1.done10).toMatchObject({ unlocked: true, progress: 1 });
    expect(ms1.done50?.unlocked).toBe(false);
    expect(ms1.done50?.progress).toBeCloseTo(13 / 50);
    expect(ms1.clean30).toMatchObject({ unlocked: true });
    expect(ms1.admin).toMatchObject({ unlocked: true, progress: 1 });
    expect(ms1.month?.unlocked).toBe(true); // November: 13 entries, all on time, nothing overdue
  });
  test('milestones on empty data', () => {
    const all = milestones([], [], T);
    expect(all.every((m) => !m.unlocked && m.progress === 0)).toBe(true);
    expect(all.map((m) => m.id)).toEqual(['clean30', 'done10', 'done50', 'admin', 'month']);
  });
});

describe('insights daily', () => {
  test('only days since the first log, capped at today, zeros in between', () => {
    const log = [entry('2026-12-03', '2026-12-03'), entry('2026-12-03', '2026-12-03'), entry('2026-12-05', '2026-12-05', { action: 'skip' })];
    const m = choresDaily(log, '2026-11-01', '2026-12-31', T);
    expect([...m.keys()]).toEqual(['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07']);
    expect(m.get('2026-12-03')).toEqual({ chores: 2 });
    expect(m.get('2026-12-05')).toEqual({ chores: 0 });
    expect(choresDaily([], '2026-11-01', T, T).size).toBe(0);
    expect(choresDaily(log, '2026-11-01', '2026-11-30', T).size).toBe(0);
  });
});

describe('entryLabel', () => {
  test('wording', () => {
    expect(entryLabel(entry(T, T))).toBe('Done on time');
    expect(entryLabel(entry('2026-12-04', T))).toBe('Done 3 days late');
    expect(entryLabel(entry('2026-12-08', T))).toBe('Done 1 day early');
    expect(entryLabel(entry(T, T, { action: 'skip' }))).toBe('Skipped');
  });
});
