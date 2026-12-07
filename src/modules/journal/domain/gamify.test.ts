import { describe, expect, test } from 'vitest';
import { eachDay } from '../../../core/dates';
import { cardCopy, hasYearEcho, milestones, weekLabel, weekScore } from './gamify';
import { dailyPrompt, PROMPTS } from './prompts';
import type { Entry } from './types';

const e = (date: string, mood?: Entry['mood'], text = 'A good day'): Entry => ({ date, text, tags: [], mood, updatedAt: 0 });
const WED = '2026-12-09';

describe('weekScore', () => {
  test('undefined with no entries', () => expect(weekScore(new Set(), WED)).toBeUndefined());
  test('Monday before writing is not a zero', () => expect(weekScore(new Set(['2026-12-06']), '2026-12-07')).toBeUndefined());
  test('Monday once written is 100', () => expect(weekScore(new Set(['2026-12-07']), '2026-12-07')).toMatchObject({ score: 100, label: 'Every day', elapsed: 1 }));
  test('elapsed days only; today pending is not counted', () => {
    // Mon written, Tue missed, Wed (today) not yet.
    expect(weekScore(new Set(['2026-12-07']), WED)).toMatchObject({ score: 50, written: 1, elapsed: 2 });
  });
  test('today written counts', () => expect(weekScore(new Set(['2026-12-07', '2026-12-08', WED]), WED)).toMatchObject({ score: 100 }));
  test('last week does not count', () => expect(weekScore(new Set(['2026-12-06', '2026-12-05']), WED)).toMatchObject({ score: 0, label: 'Quiet week' }));
  test('labels', () => expect([100, 71, 43, 14, 0].map(weekLabel)).toEqual(['Every day', 'Most days', 'Some days', 'A few lines', 'Quiet week']));
});

describe('milestones', () => {
  test('empty', () => {
    const m = milestones([], 0, WED);
    expect(m.map((x) => x.id)).toEqual(['streak7', 'streak30', 'streak100', 'entries50', 'entries365', 'onThisDay']);
    expect(m.every((x) => !x.unlocked && x.progress === 0)).toBe(true);
  });
  test('streaks and counts', () => {
    const list = eachDay('2026-11-01', '2026-12-09').map((d) => e(d));
    const m = Object.fromEntries(milestones(list, 39, WED).map((x) => [x.id, x]));
    expect(m.streak7!.unlocked).toBe(true);
    expect(m.streak30!.unlocked).toBe(true);
    expect(m.streak100!.progress).toBeCloseTo(0.39);
    expect(m.entries50!.progress).toBeCloseTo(39 / 50);
    expect(m.onThisDay!.unlocked).toBe(false);
    expect(m.onThisDay!.progress).toBeCloseTo(38 / 365);
  });
  test('on this day unlocks with an entry a year earlier', () => {
    const list = [e('2025-12-01'), e('2026-12-01')];
    expect(hasYearEcho(new Set(list.map((x) => x.date)), WED)).toBe(true);
    expect(milestones(list, 1, WED).find((x) => x.id === 'onThisDay')).toMatchObject({ unlocked: true, progress: 1 });
  });
  test('future entries do not count', () => {
    expect(hasYearEcho(new Set(['2026-12-20', '2027-12-20']), WED)).toBe(false);
    expect(milestones([e('2027-01-01')], 0, WED)[3]!.progress).toBe(0);
  });
});

describe('cardCopy', () => {
  test('written with mood and streak', () => expect(cardCopy({ todayEntry: e(WED, 4, 'Long walk'), streak: 12 })).toEqual({ hero: '“Long walk”', sub: 'Mood 4 · 12-day streak', written: true }));
  test('written, no mood, first day', () => expect(cardCopy({ todayEntry: e(WED, undefined, 'Hi'), streak: 1 }).sub).toBe('Written today'));
  test('mood only', () => expect(cardCopy({ todayEntry: e(WED, 3, ''), streak: 0 })).toMatchObject({ hero: 'Mood logged', sub: 'Mood 3' }));
  test('not written, streak alive', () => expect(cardCopy({ streak: 12, prompt: 'Who made today better?' })).toEqual({ hero: 'Who made today better?', sub: '12-day streak — keep it', written: false }));
  test('not written, no streak, prompts off', () => expect(cardCopy({ streak: 0 })).toEqual({ hero: 'Write one line', sub: 'One line is enough', written: false }));
});

describe('dailyPrompt', () => {
  test('40 distinct calm prompts, no emoji', () => {
    expect(PROMPTS).toHaveLength(40);
    expect(new Set(PROMPTS).size).toBe(40);
    for (const p of PROMPTS) {
      expect(p.length).toBeLessThanOrEqual(50);
      expect(/\p{Extended_Pictographic}/u.test(p)).toBe(false);
    }
  });
  test('deterministic and the same all day', () => expect(dailyPrompt(WED)).toBe(dailyPrompt(WED)));
  test('no repeats within 40 days, full cycle after', () => {
    const days = eachDay('2026-11-01', '2026-12-10');
    expect(new Set(days.map(dailyPrompt)).size).toBe(40);
    expect(dailyPrompt('2026-11-01')).toBe(dailyPrompt('2026-12-11'));
  });
  test('works before the epoch', () => expect(PROMPTS).toContain(dailyPrompt('1999-06-01')));
});
