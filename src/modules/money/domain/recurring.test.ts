import { describe, expect, test } from 'vitest';
import { autoPostDue, dueSoon, monthlyCost, occurrences, yearlyCost } from './recurring';
import { rec } from './fixtures';

describe('recurring', () => {
  test('occurrences in a window', () => {
    const r = rec('gym', -3000, '2026-12-03', { cadence: 'weekly' });
    expect(occurrences([r], '2026-12-01', '2026-12-20').map((o) => o.date)).toEqual(['2026-12-03', '2026-12-10', '2026-12-17']);
  });
  test('month-end anchor survives February', () => {
    const r = rec('rent', -1, '2027-01-31', { anchorDay: 31 });
    expect(occurrences([r], '2027-01-01', '2027-04-30').map((o) => o.date)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  });
  test('due soon includes overdue', () => {
    const r = rec('phone', -2000, '2026-12-01');
    expect(dueSoon([r], '2026-12-05', 7).map((o) => o.date)).toEqual(['2026-12-01']);
    expect(dueSoon([rec('x', -1, '2026-12-20')], '2026-12-05', 7)).toEqual([]);
    expect(dueSoon([rec('salary', 100, '2026-12-06')], '2026-12-05', 7)).toEqual([]);
  });
  test('auto-post catches up and is idempotent by id', () => {
    const r = rec('netflix', -1299, '2026-10-15', { autoPost: true });
    const a = autoPostDue([r], '2026-12-20', 1);
    expect(a.txs.map((t) => t.id)).toEqual(['rec:netflix:2026-10-15', 'rec:netflix:2026-11-15', 'rec:netflix:2026-12-15']);
    expect(a.next.get('netflix')).toBe('2027-01-15');
    expect(autoPostDue([{ ...r, nextDate: '2027-01-15' }], '2026-12-20', 1).txs).toEqual([]);
    expect(autoPostDue([{ ...r, autoPost: false }], '2026-12-20', 1).txs).toEqual([]);
  });
  test('costs', () => {
    expect(monthlyCost(rec('a', -12000, 'x', { cadence: 'yearly' }))).toBe(1000);
    expect(yearlyCost(rec('b', -1000, 'x', { cadence: 'weekly' }))).toBe(52000);
  });
});
