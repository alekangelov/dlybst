import { describe, expect, it } from 'vitest';
import { addDays, type ISODate } from '../core/dates';
import type { MetricDef } from '../core/module';
import { compare, findInsights, median, weeklyPick, type Source } from './engine';

const sleep: MetricDef = {
  id: 'sleep', label: 'sleep', driver: true, fmt: (v) => `${v.toFixed(1)} h`, verb: ['slept', 'more', 'less'],
  split: (m) => [`after nights under ${m} h`, `after ${m} h or more`],
};
const spend: MetricDef = { id: 'spend', label: 'spend', fmt: (v) => `€${Math.round(v / 100)}`, verb: ['spent', 'more', 'less'] };
const trained: MetricDef = { id: 'trained', label: 'training', driver: true, fmt: (v) => `${v}`, verb: ['trained', 'more', 'less'], split: () => ['on rest days', 'on training days'] };
const mood: MetricDef = { id: 'mood', label: 'mood', fmt: (v) => `${v.toFixed(1)} points`, verb: ['felt', 'better', 'worse'] };

function series(n: number, f: (i: number) => Record<string, number> | undefined): Map<ISODate, Record<string, number>> {
  const m = new Map<ISODate, Record<string, number>>();
  for (let i = 0; i < n; i++) {
    const r = f(i);
    if (r) m.set(addDays('2026-01-01', i), r);
  }
  return m;
}

describe('insights', () => {
  it('median', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });

  it('finds that short nights go with more spending', () => {
    const s: Source = { module: 'sleep', metrics: [sleep], daily: series(40, (i) => ({ sleep: i % 2 ? 5.5 : 8 })) };
    const m: Source = { module: 'money', metrics: [spend], daily: series(40, (i) => ({ spend: i % 2 ? 4000 + (i % 5) * 100 : 2200 + (i % 3) * 100 })) };
    const r = compare({ src: s, m: sleep }, { src: m, m: spend })!;
    expect(r).toBeDefined();
    expect(r.n).toBe(40);
    expect(r.text).toMatch(/^After nights under 6\.75 h you spent €\d+ more$/);
    expect(r.low).toBeGreaterThan(r.high);
  });

  it('needs 21 paired days and 7 per bucket', () => {
    const s: Source = { module: 'sleep', metrics: [sleep], daily: series(20, (i) => ({ sleep: i % 2 ? 5 : 8 })) };
    const m: Source = { module: 'money', metrics: [spend], daily: series(20, (i) => ({ spend: i % 2 ? 5000 : 1000 })) };
    expect(compare({ src: s, m: sleep }, { src: m, m: spend })).toBeUndefined();
    const lopsided: Source = { module: 'sleep', metrics: [sleep], daily: series(30, (i) => ({ sleep: i < 3 ? 5 : 8 })) };
    const m2: Source = { module: 'money', metrics: [spend], daily: series(30, (i) => ({ spend: i < 3 ? 5000 : 1000 })) };
    // median is 8, so "low" holds only 3 days
    expect(compare({ src: lopsided, m: sleep }, { src: m2, m: spend })).toBeUndefined();
  });

  it('ignores small differences', () => {
    const s: Source = { module: 'sleep', metrics: [sleep], daily: series(40, (i) => ({ sleep: i % 2 ? 6 : 8 })) };
    const m: Source = { module: 'money', metrics: [spend], daily: series(40, (i) => ({ spend: 3000 + ((i * 37) % 11) * 100 })) };
    expect(compare({ src: s, m: sleep }, { src: m, m: spend })).toBeUndefined();
  });

  it('splits 0/1 drivers and only pairs across modules', () => {
    const t: Source = { module: 'train', metrics: [trained], daily: series(42, (i) => ({ trained: i % 3 === 0 ? 1 : 0 })) };
    const j: Source = { module: 'journal', metrics: [mood], daily: series(42, (i) => (i % 7 === 6 ? undefined : { mood: i % 3 === 0 ? 4 + (i % 2) * 0.5 : 3 })) };
    const all = findInsights([t, j]);
    expect(all).toHaveLength(1);
    expect(all[0]!.text).toMatch(/^On rest days you felt 1\.\d points worse$/);
    expect(findInsights([t])).toEqual([]);
  });

  it('rotates the weekly pick through the top three', () => {
    const ins = ['a', 'b', 'c', 'd'].map((key, i) => ({ key, strength: 10 - i }) as never);
    expect(weeklyPick(ins, 0)).toBe(ins[0]);
    expect(weeklyPick(ins, 4)).toBe(ins[1]);
    expect(weeklyPick([], 3)).toBeUndefined();
  });
});
