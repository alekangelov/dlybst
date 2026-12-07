import { describe, expect, test } from 'vitest';
import {
  atClock, circMean, circMedian, circSd, clockDiff, clockOf, fmtClock, fmtDur, fmtHours, median, nightEndingAt, parseClock, resolveNight, unwrapAround, wrap,
} from './time';

const t = (s: string) => parseClock(s)!;

describe('clock helpers', () => {
  test('parse and format', () => {
    expect(parseClock('23:05')).toBe(1385);
    expect(parseClock('7:00')).toBe(420);
    expect(parseClock('00:00')).toBe(0);
    expect(parseClock('24:00')).toBeUndefined();
    expect(parseClock('12:60')).toBeUndefined();
    expect(parseClock('')).toBeUndefined();
    expect(parseClock(null)).toBeUndefined();
    expect(fmtClock(1385)).toBe('23:05');
    expect(fmtClock(-10)).toBe('23:50');
    expect(fmtClock(1440 + 30)).toBe('00:30');
    expect(fmtClock(1439.7)).toBe('00:00');
  });
  test('wrap and clockDiff go the short way round', () => {
    expect(wrap(-1)).toBe(1439);
    expect(clockDiff(t('00:10'), t('23:50'))).toBe(20);
    expect(clockDiff(t('23:50'), t('00:10'))).toBe(-20);
    expect(clockDiff(t('03:00'), t('01:00'))).toBe(120);
  });
  test('durations', () => {
    expect(fmtDur(432)).toBe('7h 12m');
    expect(fmtDur(480)).toBe('8h');
    expect(fmtDur(45)).toBe('45m');
    expect(fmtDur(0)).toBe('0m');
    expect(fmtDur(-70)).toBe('1h 10m');
    expect(fmtDur(59.6)).toBe('1h');
    expect(fmtHours(7)).toBe('7');
    expect(fmtHours(6.5)).toBe('6.5');
  });
  test('atClock and clockOf round-trip in local time', () => {
    const ms = atClock('2026-12-07', t('06:45'));
    expect(new Date(ms).getDate()).toBe(7);
    expect(clockOf(ms)).toBe(405);
  });
});

describe('resolveNight', () => {
  test('evening bed belongs to the previous day', () => {
    const r = resolveNight('2026-12-07', t('23:00'), t('07:00'));
    expect(new Date(r.bedAt).getDate()).toBe(6);
    expect((r.wakeAt - r.bedAt) / 60000).toBe(480);
  });
  test('bed after midnight stays on the wake day', () => {
    const r = resolveNight('2026-12-07', t('00:30'), t('07:00'));
    expect(new Date(r.bedAt).getDate()).toBe(7);
    expect((r.wakeAt - r.bedAt) / 60000).toBe(390);
  });
  test('bed equal to wake is a full day back, never zero or negative', () => {
    const r = resolveNight('2026-12-07', t('07:00'), t('07:00'));
    expect(r.wakeAt - r.bedAt).toBe(24 * 3600e3);
  });
  test('day sleeper: bed 06:00, wake 14:00', () => {
    const r = resolveNight('2026-12-07', t('06:00'), t('14:00'));
    expect((r.wakeAt - r.bedAt) / 60000).toBe(480);
  });
  test('nightEndingAt uses yesterday evening for a 23:00 bedtime', () => {
    const now = new Date(2026, 11, 7, 7, 12, 30).getTime();
    const r = nightEndingAt(now, t('23:00'));
    expect(r.date).toBe('2026-12-07');
    expect(r.wakeAt).toBe(now);
    expect(new Date(r.bedAt).getDate()).toBe(6);
    expect(Math.round((r.wakeAt - r.bedAt) / 60000)).toBe(493);
  });
  test('nightEndingAt with a 00:30 bedtime and an early wake', () => {
    const now = new Date(2026, 11, 7, 0, 20).getTime();
    const r = nightEndingAt(now, t('00:30'));
    // 00:30 today would be in the future, so it's the 00:30 a day earlier.
    expect(r.bedAt).toBeLessThan(r.wakeAt);
    expect(new Date(r.bedAt).getDate()).toBe(6);
  });
});

describe('circular statistics', () => {
  test('mean of 23:50 and 00:10 is midnight', () => {
    expect(clockDiff(circMean([t('23:50'), t('00:10')])!, 0)).toBeCloseTo(0, 6);
  });
  test('sd of 23:50 and 00:10 is 10 min, not hours', () => {
    expect(circSd([t('23:50'), t('00:10')])).toBeCloseTo(10, 6);
  });
  test('sd of identical times is 0', () => {
    expect(circSd([100, 100, 100])).toBeCloseTo(0, 6);
  });
  test('median across midnight', () => {
    expect(circMedian([t('23:30'), t('00:15'), t('23:45')])).toBeCloseTo(t('23:45'), 6);
    expect(circMedian([t('03:00'), t('04:00')])).toBeCloseTo(t('03:30'), 6);
  });
  test('unwrap keeps values next to the centre', () => {
    expect(unwrapAround([t('23:50'), t('00:10')], 0)).toEqual([-10, 10]);
  });
  test('empty input', () => {
    expect(circMean([])).toBeUndefined();
    expect(circSd([])).toBeUndefined();
    expect(circMedian([])).toBeUndefined();
    expect(median([])).toBeUndefined();
  });
  test('opposite times fall back to the first', () => {
    expect(circMean([0, 720])).toBe(0);
  });
  test('plain median', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });
});
