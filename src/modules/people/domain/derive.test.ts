import { describe, expect, test } from 'vitest';
import { dailyMetrics, derive, dueLabel, headline, urgency } from './derive';
import { contact, person } from './fixtures';
import { statusOf } from './people';

const T = '2026-12-07';
const S = { onboarded: true, birthdayLeadDays: 7 };

describe('headline', () => {
  test('empty', () => {
    expect(derive(S, [], [], T).headline.kind).toBe('empty');
  });
  test('most overdue person, verb from how you usually reach them', () => {
    const people = [person('mom', 14, '2026-01-01'), person('dad', 14, '2026-01-01')];
    const h = derive(S, people, [contact('mom', '2026-11-14', 'call'), contact('dad', '2026-11-20', 'text')], T).headline;
    expect(h).toMatchObject({ kind: 'overdue', hero: 'Call Mom', sub: '23 days · every 2 weeks', personId: 'mom' });
    const t = derive(S, [person('dad', 7, '2026-01-01')], [contact('dad', '2026-11-20', 'text')], T).headline;
    expect(t.hero).toBe('Text Dad');
  });
  test('birthday soon when nobody is overdue', () => {
    const people = [person('anna', 14, '2026-01-01', { birthday: '12-10', gifts: ['Book', 'Scarf'] }), person('bo', 14, '2026-01-01')];
    const h = derive(S, people, [contact('anna', '2026-12-01'), contact('bo', '2026-12-05')], T).headline;
    expect(h).toMatchObject({ kind: 'birthday', hero: 'Anna’s birthday', sub: 'in 3 days · 2 gift ideas' });
  });
  test('overdue beats an upcoming birthday', () => {
    const people = [person('anna', 14, '2026-01-01', { birthday: '12-10' }), person('bo', 7, '2026-01-01')];
    expect(derive(S, people, [contact('anna', '2026-12-01')], T).headline.kind).toBe('overdue');
  });
  test('birthday today beats everything, with age', () => {
    const people = [person('james', 14, '2026-01-01', { birthday: '1990-12-07' }), person('bo', 7, '2026-01-01')];
    const h = derive(S, people, [], T).headline;
    expect(h).toMatchObject({ kind: 'birthdayToday', hero: 'James’ birthday', sub: 'turns 36 today' });
  });
  test('calm shows who is next', () => {
    const people = [person('a', 7, '2026-01-01'), person('b', 7, '2026-01-01')];
    const h = derive(S, people, [contact('a', '2026-12-06'), contact('b', '2026-12-02')], T).headline;
    expect(h).toEqual({ kind: 'calm', hero: 'All caught up', sub: 'Next: B, due in 2 days' });
  });
  test('headline() takes statuses directly', () => {
    expect(headline([], [statusOf(person('a', 7, T), undefined, T)], [], []).sub).toBe('Next: A, due in 7 days');
  });
});

describe('model', () => {
  const people = [person('mom', 7, '2026-01-01'), person('gran', 7, '2026-01-01'), person('x', 7, '2026-01-01', { archived: true })];
  test('flags and lists', () => {
    const m = derive(S, people, [contact('mom', '2026-12-06'), contact('gran', '2026-11-20')], T);
    expect(m.queue.map((s) => s.person.id)).toEqual(['gran']);
    expect(m.rest.map((s) => s.person.id)).toEqual(['mom']);
    expect(m.nobodyOverdue).toBe(false);
    expect(m.warn).toBe(true); // 17 > 14
    expect(m.active.map((p) => p.id)).toEqual(['gran', 'mom']);
    expect(m.log[0]?.date).toBe('2026-12-06');
    expect(urgency(m)).toBe(60);
  });
  test('urgency ladder', () => {
    expect(urgency(derive({ ...S, onboarded: false }, [], [], T))).toBe(5);
    expect(urgency(derive(S, [], [], T))).toBe(0);
    expect(urgency(derive(S, [person('a', 7, '2026-11-28')], [], T))).toBe(40);
    expect(urgency(derive(S, [person('a', 7, '2026-12-01', { birthday: '12-07' })], [], T))).toBe(70);
    expect(urgency(derive(S, [person('a', 7, '2026-12-01', { birthday: '12-09' })], [], T))).toBe(25);
  });
  test('due label', () => {
    expect(dueLabel(statusOf(person('a', 7, '2026-01-01'), '2026-11-30', T))).toBe('due today');
    expect(dueLabel(statusOf(person('a', 7, '2026-01-01'), '2026-11-27', T))).toBe('3 days over');
  });
});

describe('daily metrics', () => {
  test('only from the first contact on; 0 on days without', () => {
    const d = dailyMetrics([contact('a', '2026-12-03'), contact('b', '2026-12-03'), contact('a', '2026-12-05')], '2026-12-01', '2026-12-06');
    expect([...d.entries()]).toEqual([
      ['2026-12-03', { social: 1, contacts: 2 }],
      ['2026-12-04', { social: 0, contacts: 0 }],
      ['2026-12-05', { social: 1, contacts: 1 }],
      ['2026-12-06', { social: 0, contacts: 0 }],
    ]);
  });
  test('empty log / range before first contact', () => {
    expect(dailyMetrics([], '2026-12-01', '2026-12-06').size).toBe(0);
    expect(dailyMetrics([contact('a', '2026-12-10')], '2026-12-01', '2026-12-06').size).toBe(0);
  });
});
