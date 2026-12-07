import { describe, expect, it } from 'vitest';
import { combinedScore, orderCards, ringStreak, ringValue } from './day';

describe('day ring', () => {
  it('is the share of dos done', () => {
    expect(ringValue([])).toBeUndefined();
    expect(ringValue([{ done: true, label: 'a' }, { done: false, label: 'b' }])).toBe(0.5);
  });
  it('orders pinned first, then by urgency, ties by enabled order', () => {
    const u: Record<string, number> = { money: 10, train: 40, sleep: 10, people: 0 };
    expect(orderCards(['money', 'train', 'sleep', 'people'], [], (id) => u[id] ?? 0)).toEqual(['train', 'money', 'sleep', 'people']);
    expect(orderCards(['money', 'train', 'sleep', 'people'], ['people'], (id) => u[id] ?? 0)).toEqual(['people', 'train', 'money', 'sleep']);
    expect(orderCards(['money'], ['train'], () => 0)).toEqual(['money']);
  });
  it('averages week scores that exist', () => {
    expect(combinedScore([undefined])).toBeUndefined();
    expect(combinedScore([80, undefined, 61])).toBe(71);
  });
  it('counts full-ring streaks', () => {
    const h = { '2026-01-01': 1, '2026-01-02': 1, '2026-01-03': 0.5, '2026-01-04': 1, '2026-01-05': 1 };
    expect(ringStreak(h, '2026-01-06')).toBe(2);
    expect(ringStreak({ ...h, '2026-01-06': 1 }, '2026-01-06')).toBe(3);
  });
});
