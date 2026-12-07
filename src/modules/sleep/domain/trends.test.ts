import { describe, expect, test } from 'vitest';
import { night } from './fixtures';
import { trends } from './trends';
import { fmtClock } from './time';

const today = '2026-12-07'; // Monday

describe('trends', () => {
  test('empty', () => {
    const t = trends([], today);
    expect(t.duration).toEqual([]);
    expect(t.midpoint).toEqual([]);
    expect(t.work).toEqual({ nights: 0, avgMin: undefined, mid: undefined });
    expect(t.shift).toBeUndefined();
    expect(t.avgQuality).toBeUndefined();
  });
  test('series, sides and the weekend shift', () => {
    const ns = [
      night('2026-12-04', '22:50', '06:50', 3), // Fri wake, mid 02:50
      night('2026-12-05', '01:00', '09:00', 5), // Sat, mid 05:00
      night('2026-12-06', '00:30', '08:30'), // Sun, mid 04:30
      night(today, '23:10', '07:10', 4), // Mon, mid 03:10
      night('2026-10-01', '23:00', '07:00'), // outside the window
    ];
    const t = trends(ns, today);
    expect(t.duration.map((p) => p.x)).toEqual([-3, -2, -1, 0]);
    expect(t.duration[0]!.y).toBe(8);
    expect(t.work.nights).toBe(2);
    expect(t.free.nights).toBe(2);
    expect(fmtClock(t.work.mid!)).toBe('03:00');
    expect(fmtClock(t.free.mid!)).toBe('04:45');
    expect(t.shift).toBeCloseTo(105, 6);
    expect(t.avgQuality).toBe(4);
  });
  test('midpoints around midnight stay continuous', () => {
    const ns = [night('2026-12-06', '20:50', '02:50'), night(today, '21:10', '03:10')];
    const ys = trends(ns, today).midpoint.map((p) => p.y);
    expect(Math.abs(ys[1]! - ys[0]!)).toBeCloseTo(20, 6);
  });
});
