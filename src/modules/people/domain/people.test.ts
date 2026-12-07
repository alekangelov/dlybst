import { describe, expect, test } from 'vitest';
import { contact, person } from './fixtures';
import { addedOn, byUrgency, cadenceLabel, daysLabel, historyOf, inDaysLabel, lastContacts, matchName, overdueQueue, statuses, statusOf, upNext, usualKind } from './people';

const T = '2026-12-07';

describe('status', () => {
  test('counts from the last contact', () => {
    const s = statusOf(person('mom', 7, '2026-10-01'), '2026-11-14', T);
    expect(s).toMatchObject({ since: 23, over: 16, overdue: true, long: true, dueOn: '2026-11-21' });
    expect(s.ratio).toBeCloseTo(16 / 7);
  });
  test('never contacted counts from the day added', () => {
    const s = statusOf(person('dad', 14, '2026-11-30'), undefined, T);
    expect(s).toMatchObject({ since: 7, over: -7, overdue: false, dueOn: '2026-12-14' });
    expect(s.last).toBeUndefined();
  });
  test('due day itself is not overdue; the day after is', () => {
    const p = person('a', 7, '2026-01-01');
    expect(statusOf(p, '2026-11-30', T).overdue).toBe(false);
    expect(statusOf(p, '2026-11-29', T).overdue).toBe(true);
  });
  test('exactly 2× cadence is not "long"; one more day is', () => {
    const p = person('a', 7, '2026-01-01');
    expect(statusOf(p, '2026-11-23', T).long).toBe(false);
    expect(statusOf(p, '2026-11-22', T).long).toBe(true);
  });
  test('contact today resets to 0', () => {
    expect(statusOf(person('a', 7, '2026-01-01'), T, T)).toMatchObject({ since: 0, overdue: false });
  });
  test('added late in the evening counts from that local day (midnight crossing)', () => {
    const p = { ...person('a', 1, '2026-12-06'), createdAt: new Date(2026, 11, 6, 23, 59).getTime() };
    expect(addedOn(p)).toBe('2026-12-06');
    expect(statusOf(p, undefined, T).since).toBe(1);
  });
  test('cadence 0 is treated as 1', () => {
    expect(statusOf(person('a', 0, '2026-12-05'), undefined, T).over).toBe(1);
  });
  test('lastContacts picks the latest, respects upTo', () => {
    const log = [contact('a', '2026-12-01'), contact('a', '2026-12-05'), contact('a', '2026-12-09'), contact('b', '2026-11-01')];
    expect(lastContacts(log).get('a')).toBe('2026-12-09');
    expect(lastContacts(log, T).get('a')).toBe('2026-12-05');
    expect(lastContacts([]).size).toBe(0);
  });
});

describe('queue', () => {
  const people = [
    person('mom', 7, '2026-01-01'),
    person('zed', 7, '2026-01-01'),
    person('amy', 7, '2026-01-01'),
    person('gran', 14, '2026-01-01'),
    person('pete', 90, '2026-01-01'),
    person('gone', 7, '2026-01-01', { archived: true }),
  ];
  const log = [
    contact('mom', '2026-11-27'), // 10 since, 3 over
    contact('zed', '2026-11-27'), // 3 over, same ratio as mom → name
    contact('amy', '2026-12-05'), // fine
    contact('gran', '2026-11-20'), // 17 since, 3 over, ratio 3/14 < 3/7
    contact('pete', '2026-11-01'), // 36, fine
  ];
  const all = statuses(people, log, T);
  test('archived people are left out', () => {
    expect(all.map((s) => s.person.id)).not.toContain('gone');
  });
  test('sorted by days over, then ratio, then name', () => {
    expect(overdueQueue(all).map((s) => s.person.id)).toEqual(['mom', 'zed', 'gran']);
  });
  test('more days over wins regardless of ratio', () => {
    const q = overdueQueue(statuses([person('a', 7, '2026-01-01'), person('b', 90, '2026-01-01')], [contact('a', '2026-11-28'), contact('b', '2026-09-01')], T));
    expect(q.map((s) => s.person.id)).toEqual(['b', 'a']);
  });
  test('the rest sorted by next due', () => {
    expect(upNext(all).map((s) => s.person.id)).toEqual(['amy', 'pete']);
    expect(byUrgency(all).map((s) => s.person.id)).toEqual(['mom', 'zed', 'gran', 'amy', 'pete']);
  });
  test('empty', () => {
    expect(overdueQueue(statuses([], [], T))).toEqual([]);
  });
});

describe('labels and helpers', () => {
  test('cadence', () => {
    expect([1, 7, 14, 30, 90, 10, 21, 365].map(cadenceLabel)).toEqual(['every day', 'every week', 'every 2 weeks', 'every month', 'every 3 months', 'every 10 days', 'every 3 weeks', 'every year']);
  });
  test('days', () => {
    expect([0, 1, 23].map(daysLabel)).toEqual(['today', '1 day', '23 days']);
    expect([0, 1, -1, 3, -4].map(inDaysLabel)).toEqual(['today', 'tomorrow', 'yesterday', 'in 3 days', '4 days ago']);
  });
  test('usual kind: most frequent, ties to most recent', () => {
    expect(usualKind('a', [])).toBeUndefined();
    expect(usualKind('a', [contact('a', '2026-12-01', 'text'), contact('a', '2026-12-02', 'text'), contact('a', '2026-12-03', 'met')])).toBe('text');
    expect(usualKind('a', [contact('a', '2026-12-01', 'text'), contact('a', '2026-12-03', 'met'), contact('b', '2026-12-04', 'met')])).toBe('met');
  });
  test('history newest first, one person', () => {
    const h = historyOf('a', [contact('a', '2026-12-01'), contact('b', '2026-12-05'), contact('a', '2026-12-03')]);
    expect(h.map((c) => c.date)).toEqual(['2026-12-03', '2026-12-01']);
  });
  test('name search ignores case and accents', () => {
    expect(matchName('Zoë Šťastná', 'stast')).toBe(true);
    expect(matchName('Mom', 'MO ')).toBe(true);
    expect(matchName('Mom', 'dad')).toBe(false);
  });
});
