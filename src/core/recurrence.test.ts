import { describe, expect, it } from 'vitest';
import { everyLabel, firstAfter, occurrencesUntil, stepAfter } from './recurrence';

describe('recurrence', () => {
  it('steps by days, weeks, months and years', () => {
    expect(stepAfter('2026-01-30', { n: 3, unit: 'day' })).toBe('2026-02-02');
    expect(stepAfter('2026-01-30', { n: 2, unit: 'week' })).toBe('2026-02-13');
    expect(stepAfter('2026-01-31', { n: 1, unit: 'month' }, 31)).toBe('2026-02-28');
    expect(stepAfter('2026-02-28', { n: 1, unit: 'month' }, 31)).toBe('2026-03-31');
    expect(stepAfter('2024-02-29', { n: 1, unit: 'year' }, 29)).toBe('2025-02-28');
  });
  it('lists occurrences and catches up past today', () => {
    expect(occurrencesUntil('2026-01-01', '2026-01-20', { n: 1, unit: 'week' })).toEqual(['2026-01-01', '2026-01-08', '2026-01-15']);
    expect(firstAfter('2026-01-01', '2026-01-15', { n: 1, unit: 'week' })).toBe('2026-01-22');
    expect(firstAfter('2026-02-01', '2026-01-15', { n: 1, unit: 'week' })).toBe('2026-02-01');
  });
  it('labels', () => {
    expect(everyLabel({ n: 1, unit: 'month' })).toBe('Monthly');
    expect(everyLabel({ n: 3, unit: 'month' })).toBe('Every 3 months');
  });
});
