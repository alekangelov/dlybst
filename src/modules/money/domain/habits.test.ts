import { describe, expect, test } from 'vitest';
import { heatLevel, logStreak, noSpendStreak, scoreWeek, weekStreak, type DayFacts } from './habits';

const facts = (o: Partial<DayFacts> = {}): DayFacts => ({
  spend: new Map(), logged: new Set(), noSpend: new Set(), saved: new Set(),
  budgetFor: () => 2000, wantsOverOn: () => 0, since: '2026-01-01', ...o,
});

describe('weekly score', () => {
  test('perfect week', () => {
    const days = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];
    const w = scoreWeek(facts({ logged: new Set(days), saved: new Set(['2026-12-01']) }), '2026-12-02', '2026-12-10');
    expect(w.score).toBe(100);
    expect(w.label).toBe('Flawless week');
  });
  test('over budget days, missed logs, impulse overspend', () => {
    const f = facts({ spend: new Map([['2026-12-01', 5000]]), logged: new Set(['2026-12-01']), wantsOverOn: () => 1 });
    const w = scoreWeek(f, '2026-12-01', '2026-12-10');
    expect(w.parts).toEqual({ under: 34, logged: 4, impulse: 7, saved: 0 });
  });
  test('running week counts elapsed days only', () => {
    const w = scoreWeek(facts({ logged: new Set(['2026-12-07']) }), '2026-12-07', '2026-12-07');
    expect(w.days).toBe(1);
    expect(w.parts.logged).toBe(25);
  });
  test('streak', () => {
    const s = (score: number) => ({ score }) as never;
    expect(weekStreak([s(80), s(50), s(75), s(90)], s(40))).toBe(2);
    expect(weekStreak([s(80)], s(70))).toBe(2);
  });
});

describe('streaks', () => {
  test('no-spend streak breaks on spend', () => {
    const f = facts({ noSpend: new Set(['2026-12-05', '2026-12-06', '2026-12-04']), spend: new Map([['2026-12-04', 300]]) });
    expect(noSpendStreak(f, '2026-12-07')).toBe(2);
    expect(noSpendStreak(f, '2026-12-06')).toBe(2);
  });
  test('log streak includes no-spend check-ins', () => {
    const f = facts({ logged: new Set(['2026-12-05', '2026-12-07']), noSpend: new Set(['2026-12-06']) });
    expect(logStreak(f, '2026-12-07')).toBe(3);
  });
  test('heat levels', () => {
    expect([0, 500, 2000, 3000, 9000].map((s) => heatLevel(s, 2000))).toEqual([0, 1, 2, 3, 4]);
  });
});
