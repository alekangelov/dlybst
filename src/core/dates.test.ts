import { describe, expect, test } from 'vitest';
import { addMonths, daysBetween, periodFor, periodLabel, shiftPeriod, weekStart } from './dates';

describe('periods', () => {
  test('calendar month', () => {
    expect(periodFor('2026-12-07', 1)).toEqual({ key: '2026-12-01', start: '2026-12-01', end: '2026-12-31', days: 31 });
  });
  test('payday 25th', () => {
    expect(periodFor('2026-12-07', 25)).toMatchObject({ start: '2026-11-25', end: '2026-12-24', days: 30 });
    expect(periodFor('2026-12-25', 25)).toMatchObject({ start: '2026-12-25', end: '2027-01-24' });
    expect(periodFor('2027-01-10', 25).start).toBe('2026-12-25');
  });
  test('payday 31 clamps to month end', () => {
    expect(periodFor('2027-02-28', 31)).toMatchObject({ start: '2027-02-28', end: '2027-03-30' });
    expect(periodFor('2027-02-27', 31)).toMatchObject({ start: '2027-01-31', end: '2027-02-27' });
  });
  test('shift', () => {
    const p = periodFor('2026-12-07', 25);
    expect(shiftPeriod(p, -1, 25).start).toBe('2026-10-25');
    expect(shiftPeriod(p, 1, 25).start).toBe('2026-12-25');
    expect(shiftPeriod(periodFor('2026-01-15', 1), -1, 1).start).toBe('2025-12-01');
  });
  test('labels', () => {
    expect(periodLabel(periodFor('2026-12-07', 1))).toBe('December');
    expect(periodLabel(periodFor('2026-12-07', 25))).toBe('25 Nov – 24 Dec');
  });
});

test('addMonths keeps the anchor day', () => {
  expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
  expect(addMonths('2027-02-28', 1, 31)).toBe('2027-03-31');
  expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
});

test('daysBetween across DST and weekStart', () => {
  expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
  expect(weekStart('2026-12-07')).toBe('2026-12-07'); // Monday
  expect(weekStart('2026-12-13')).toBe('2026-12-07');
});
