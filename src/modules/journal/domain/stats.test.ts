import { describe, expect, test } from 'vitest';
import { addDays, eachDay } from '../../../core/dates';
import { bestStreak, bestWeekday, currentStreak, dailyMetrics, indexByDate, moodAverage, moodByWeekday, moodCells, moodLevel, onThisDay, tagStats, trackingSince, yearsAgo } from './stats';
import type { Entry } from './types';

const e = (date: string, mood?: Entry['mood'], tags: string[] = [], text = 'x'): Entry => ({ date, text, tags, mood, updatedAt: 0 });
const set = (...d: string[]) => new Set(d);
const TODAY = '2026-12-07'; // a Monday

describe('currentStreak', () => {
  test('nothing written', () => expect(currentStreak(set(), TODAY)).toBe(0));
  test('ends today', () => expect(currentStreak(set('2026-12-05', '2026-12-06', '2026-12-07'), TODAY)).toBe(3));
  test('today not written yet keeps yesterday’s streak', () => expect(currentStreak(set('2026-12-05', '2026-12-06'), TODAY)).toBe(2));
  test('a missed yesterday breaks it', () => expect(currentStreak(set('2026-12-04', '2026-12-05'), TODAY)).toBe(0));
  test('just today', () => expect(currentStreak(set(TODAY), TODAY)).toBe(1));
  test('crosses month and year ends', () => {
    const days = eachDay('2026-12-25', '2027-01-02');
    expect(currentStreak(new Set(days), '2027-01-02')).toBe(9);
  });
  test('ignores future entries', () => expect(currentStreak(set('2026-12-08', '2026-12-06'), TODAY)).toBe(1));
});

describe('bestStreak', () => {
  test('empty', () => expect(bestStreak(set(), TODAY)).toBe(0));
  test('longest run anywhere', () => expect(bestStreak(set('2026-11-01', '2026-11-02', '2026-11-03', '2026-11-05', '2026-12-06', '2026-12-07'), TODAY)).toBe(3));
  test('across DST change', () => expect(bestStreak(new Set(eachDay('2026-10-23', '2026-10-28')), TODAY)).toBe(6));
  test('future days do not count', () => expect(bestStreak(set('2026-12-07', '2026-12-08', '2026-12-09'), TODAY)).toBe(1));
});

describe('onThisDay', () => {
  test('same day in earlier years, newest first', () => {
    const m = onThisDay(indexByDate([e('2025-12-07'), e('2023-12-07'), e('2026-11-07'), e(TODAY)]), TODAY);
    expect(m.map((x) => [x.label, x.entry.date])).toEqual([['1 year ago', '2025-12-07'], ['3 years ago', '2023-12-07']]);
  });
  test('falls back to a month and a week ago', () => {
    const m = onThisDay(indexByDate([e('2026-11-07'), e('2026-11-30'), e('2026-12-01')]), TODAY);
    expect(m.map((x) => [x.label, x.entry.date])).toEqual([['A month ago', '2026-11-07'], ['A week ago', '2026-11-30']]);
  });
  test('nothing to show', () => expect(onThisDay(indexByDate([e(TODAY), e('2026-12-06')]), TODAY)).toEqual([]));
  test('month ago clamps to month end', () => expect(onThisDay(indexByDate([e('2027-02-28')]), '2027-03-31').map((x) => x.label)).toEqual(['A month ago']));
  test('29 Feb shows on 28 Feb in a non-leap year', () => {
    const m = onThisDay(indexByDate([e('2028-02-29')]), '2029-02-28');
    expect(m.map((x) => x.label)).toEqual(['1 year ago']);
  });
  test('29 Feb does not show on 28 Feb of a leap year', () => {
    expect(onThisDay(indexByDate([e('2028-02-29')]), '2032-02-28')).toEqual([]);
  });
  test('yearsAgo clamps leap day', () => {
    expect(yearsAgo('2028-02-29', 1)).toBe('2027-02-28');
    expect(yearsAgo(TODAY, 1)).toBe('2025-12-07');
  });
});

describe('mood', () => {
  const list = [e('2026-12-07', 5), e('2026-12-06', 3), e('2026-12-01', 1), e('2026-11-01', 4), e('2026-12-05')];
  test('averages over the window', () => {
    expect(moodAverage(list, TODAY, 7)).toBe(3);
    expect(moodAverage(list, TODAY, 1)).toBe(5);
    expect(moodAverage(list, TODAY, 40)).toBe(3.25);
  });
  test('undefined with no moods', () => expect(moodAverage([e(TODAY)], TODAY, 7)).toBeUndefined());
  test('by weekday', () => {
    const w = moodByWeekday(list);
    expect(w).toHaveLength(7);
    expect(w[0]).toEqual({ dow: 0, avg: 5, n: 1 }); // Mon 7 Dec
    expect(w[6]).toEqual({ dow: 6, avg: 3.5, n: 2 }); // Sun 6 Dec, Sun 1 Nov
    expect(w[1]).toEqual({ dow: 1, avg: 1, n: 1 }); // Tue 1 Dec
    expect(w[2]!.avg).toBeUndefined();
  });
  test('best weekday', () => {
    expect(bestWeekday(moodByWeekday(list))).toBe(0);
    expect(bestWeekday(moodByWeekday([e('2026-12-08', 4), e('2026-12-10', 4)]))).toBe(1);
    expect(bestWeekday(moodByWeekday([e(TODAY)]))).toBeUndefined();
  });
  test('levels', () => {
    expect([undefined, 1, 2, 3, 4, 5].map((m) => moodLevel(m as Entry['mood']))).toEqual([0, 1, 1, 2, 3, 4]);
  });
  test('cells mark written days without mood', () => {
    const cells = moodCells(indexByDate(list), [['2026-12-05', '2026-12-06', '2026-12-08']]);
    expect(cells[0]!.map((c) => [c.level, c.mark, c.written])).toEqual([[0, true, true], [2, false, true], [0, false, false]]);
  });
});

test('tagStats', () => {
  const s = tagStats([e('2026-12-01', 4, ['gym', 'work']), e('2026-12-02', 2, ['work']), e('2026-12-03', undefined, ['gym', 'work']), e('2026-12-04', 5, ['family'])]);
  expect(s).toEqual([
    { tag: 'work', count: 3, mood: 3 },
    { tag: 'gym', count: 2, mood: 4 },
    { tag: 'family', count: 1, mood: 5 },
  ]);
  expect(tagStats([e(TODAY, undefined, ['solo'])])).toEqual([{ tag: 'solo', count: 1, mood: undefined }]);
});

describe('trackingSince', () => {
  test('empty', () => expect(trackingSince(set(), TODAY)).toBeUndefined());
  test('skips an old one-off', () => expect(trackingSince(set('2025-12-07', '2026-11-01', '2026-11-20'), TODAY)).toBe('2026-11-01'));
  test('a short gap keeps the start', () => expect(trackingSince(set('2026-10-01', '2026-10-20', '2026-11-15'), TODAY)).toBe('2026-10-01'));
});

describe('dailyMetrics', () => {
  const list = [e('2026-12-01', 4), e('2026-12-02'), e('2026-12-04', 2)];
  test('only days since the first entry; wrote 1/0; mood only when set', () => {
    const m = dailyMetrics(list, '2026-11-25', '2026-12-10', '2026-12-05');
    expect([...m.entries()]).toEqual([
      ['2026-12-01', { wrote: 1, mood: 4 }],
      ['2026-12-02', { wrote: 1 }],
      ['2026-12-03', { wrote: 0 }],
      ['2026-12-04', { wrote: 1, mood: 2 }],
    ]);
  });
  test('today counts once written', () => {
    const m = dailyMetrics([...list, e('2026-12-05', 3)], '2026-12-01', '2026-12-10', '2026-12-05');
    expect(m.get('2026-12-05')).toEqual({ wrote: 1, mood: 3 });
    expect(m.has('2026-12-06')).toBe(false);
  });
  test('empty and inverted ranges', () => {
    expect(dailyMetrics([], '2026-12-01', '2026-12-07', TODAY).size).toBe(0);
    expect(dailyMetrics(list, '2026-12-03', '2026-12-02', TODAY).size).toBe(0);
    expect(dailyMetrics(list, '2026-11-01', '2026-11-30', TODAY).size).toBe(0);
  });
  test('range bounds respected', () => {
    const m = dailyMetrics(list, '2026-12-02', '2026-12-03', TODAY);
    expect([...m.keys()]).toEqual(['2026-12-02', '2026-12-03']);
    expect(addDays('2026-12-03', 1)).toBe('2026-12-04');
  });
});
