import { describe, expect, test } from 'vitest';
import { clearStreak, contactsPerWeek, countsByPerson, expectedPerWeek, milestones, monthCoverage, overdueDays, weekScore } from './history';
import { contact, person } from './fixtures';

describe('overdue days', () => {
  test('nothing before the first person was added; contact on the day counts', () => {
    const p = [person('a', 2, '2026-12-01')];
    const log = [contact('a', '2026-12-04')];
    const d = overdueDays(p, log, '2026-11-28', '2026-12-07');
    expect([...d.keys()][0]).toBe('2026-12-01');
    // 01..03: since 0,1,2 → fine; 04 contacted; 05,06 fine; 07: 3 since → overdue
    expect([...d.values()]).toEqual([false, false, false, false, false, false, true]);
  });
  test('people added later are ignored before they exist', () => {
    const p = [person('a', 7, '2026-12-01'), person('b', 1, '2026-12-05')];
    const d = overdueDays(p, [contact('b', '2026-12-06')], '2026-12-01', '2026-12-07');
    expect(d.get('2026-12-04')).toBe(false);
    expect(d.get('2026-12-06')).toBe(false);
    expect(d.get('2026-12-07')).toBe(false);
    expect(overdueDays(p, [], '2026-12-07', '2026-12-07').get('2026-12-07')).toBe(true);
  });
  test('archived people never count; empty input is empty', () => {
    expect(overdueDays([person('a', 1, '2026-01-01', { archived: true })], [], '2026-12-01', '2026-12-07').size).toBe(0);
    expect(overdueDays([], [], '2026-12-01', '2026-12-07').size).toBe(0);
  });
});

describe('streak', () => {
  test('current run ending today and best run', () => {
    const p = [person('a', 3, '2026-11-01')];
    // overdue on 11-04..11-09 (contact 11-10), then fine until today 11-20 (since 10-? ) — keep contacting
    const log = ['2026-11-10', '2026-11-13', '2026-11-16', '2026-11-19'].map((d) => contact('a', d));
    const s = clearStreak(p, log, '2026-11-20');
    expect(s.current).toBe(11); // 11-10 .. 11-20
    expect(s.best).toBe(11);
  });
  test('overdue today → 0, best kept', () => {
    const p = [person('a', 3, '2026-11-01')];
    const s = clearStreak(p, [contact('a', '2026-11-03')], '2026-11-10');
    expect(s).toEqual({ current: 0, best: 6 }); // 11-01..11-06
  });
  test('nobody → zero', () => {
    expect(clearStreak([], [], '2026-11-10')).toEqual({ current: 0, best: 0 });
  });
});

describe('weeks and counts', () => {
  test('contacts per week, Monday start, current week last', () => {
    const log = [contact('a', '2026-12-07'), contact('a', '2026-12-06'), contact('b', '2026-11-30'), contact('a', '2026-11-29'), contact('a', '2026-12-08')];
    // 2026-12-07 is a Monday
    expect(contactsPerWeek(log, '2026-12-07', 3)).toEqual([
      { start: '2026-11-23', count: 1 },
      { start: '2026-11-30', count: 2 },
      { start: '2026-12-07', count: 1 },
    ]);
  });
  test('counts by person including zeros', () => {
    const people = [person('a', 7, '2026-01-01'), person('b', 7, '2026-01-01'), person('c', 7, '2026-01-01')];
    const c = countsByPerson(people, [contact('b', '2026-12-01'), contact('b', '2026-12-02'), contact('a', '2026-12-03'), contact('a', '2025-01-01')], '2026-11-01', '2026-12-07');
    expect(c.map((x) => [x.person.id, x.count])).toEqual([['b', 2], ['a', 1], ['c', 0]]);
  });
  test('expected per week', () => {
    expect(expectedPerWeek([person('a', 7, '2026-01-01'), person('b', 14, '2026-01-01')])).toBeCloseTo(1.5);
  });
});

describe('week score', () => {
  const people = [person('a', 7, '2026-01-01'), person('b', 7, '2026-01-01')];
  test('all within cadence and enough contacts → 100', () => {
    const w = weekScore(people, [contact('a', '2026-12-07'), contact('b', '2026-12-08')], '2026-12-08');
    expect(w).toMatchObject({ score: 100, label: 'Close week', within: 1, contacts: 2 });
  });
  test('half overdue, no contacts this week', () => {
    const w = weekScore(people, [contact('a', '2026-12-05'), contact('b', '2026-11-01')], '2026-12-08');
    expect(w).toMatchObject({ score: 35, within: 0.5, contacts: 0, label: 'Quiet week' });
  });
  test('nobody → undefined', () => {
    expect(weekScore([], [], '2026-12-08')).toBeUndefined();
  });
});

describe('milestones', () => {
  const T = '2026-12-07';
  test('month coverage', () => {
    const people = [person('a', 7, '2026-01-01'), person('b', 7, '2026-01-01'), person('late', 7, '2027-01-05')];
    expect(monthCoverage(people, [contact('a', '2026-12-02'), contact('a', '2026-11-30')], T)).toEqual({ contacted: 1, total: 2 });
  });
  test('unlocks', () => {
    const people = [person('a', 2, '2026-10-01', { birthday: '1960-11-15' }), person('b', 60, '2026-10-01')];
    const log = [];
    for (let i = 0; i < 60; i++) log.push(contact('a', `2026-${i < 30 ? '10' : '11'}-${String((i % 30) + 1).padStart(2, '0')}`));
    log.push(contact('b', '2026-11-03'));
    const ms = milestones(people, log, T);
    const by = Object.fromEntries(ms.map((m) => [m.id, m]));
    expect(by.contacts50?.unlocked).toBe(true);
    expect(by.fullMonth?.unlocked).toBe(true); // November: both reached
    expect(by.birthday?.unlocked).toBe(true); // contact on 11-15
    expect(by.clear30?.unlocked).toBe(true);
    expect(by.clear7?.progress).toBe(1);
  });
  test('progress when locked', () => {
    const people = [person('a', 7, '2026-12-01'), person('b', 7, '2026-12-01')];
    const by = Object.fromEntries(milestones(people, [contact('a', '2026-12-03')], T).map((m) => [m.id, m]));
    expect(by.contacts50).toMatchObject({ unlocked: false, progress: 1 / 50 });
    expect(by.fullMonth).toMatchObject({ unlocked: false, progress: 0.5 });
    expect(by.birthday).toMatchObject({ unlocked: false, progress: 0 });
    expect(by.clear7).toMatchObject({ unlocked: true });
    expect(by.clear30?.progress).toBeCloseTo(7 / 30);
  });
  test('empty', () => {
    expect(milestones([], [], T).every((m) => !m.unlocked && m.progress === 0)).toBe(true);
  });
});
