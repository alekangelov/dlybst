import { describe, expect, test } from 'vitest';
import { agenda, anchorFor, canSkip, counts, doneNext, dueLabel, inLabel, needsWarn, newItem, remindOf, sections, skipNext, spanLabel, statusOf } from './items';
import { defaultDate, PRESETS, presetDraft } from './presets';
import { cardInfo, nameList, urgencyOf } from './summary';
import type { Item } from './types';

const T = '2026-12-07';
let n = 0;
const item = (p: Partial<Item> = {}): Item => ({ id: `i${n++}`, name: 'Thing', kind: 'chore', nextDate: T, active: true, createdAt: 0, ...p });

describe('status', () => {
  test('overdue / today / soon / later with days', () => {
    expect(statusOf(item({ nextDate: '2026-12-05' }), T)).toEqual({ state: 'overdue', days: -2 });
    expect(statusOf(item({ nextDate: T }), T)).toEqual({ state: 'today', days: 0 });
    expect(statusOf(item({ nextDate: '2026-12-08' }), T)).toEqual({ state: 'later', days: 1 });
    expect(statusOf(item({ nextDate: '2026-12-08', remindDays: 2 }), T).state).toBe('soon');
    expect(statusOf(item({ kind: 'admin', nextDate: '2027-01-06' }), T)).toEqual({ state: 'soon', days: 30 });
    expect(statusOf(item({ kind: 'admin', nextDate: '2027-01-07' }), T).state).toBe('later');
  });
  test('remind defaults: 0 for chores, 30 for admin; negatives clamp', () => {
    expect(remindOf({ kind: 'chore' })).toBe(0);
    expect(remindOf({ kind: 'admin' })).toBe(30);
    expect(remindOf({ kind: 'admin', remindDays: 180 })).toBe(180);
    expect(remindOf({ kind: 'chore', remindDays: -3 })).toBe(0);
  });
  test('crosses month and year ends', () => {
    expect(statusOf(item({ nextDate: '2027-01-01' }), '2026-12-31').days).toBe(1);
    expect(statusOf(item({ nextDate: '2026-12-31' }), '2027-01-01').state).toBe('overdue');
  });
});

describe('agenda', () => {
  test('active only, earliest first, then name', () => {
    const rows = agenda(
      [item({ name: 'B', nextDate: '2026-12-09' }), item({ name: 'Z', nextDate: '2026-12-01' }), item({ name: 'A', nextDate: '2026-12-09' }), item({ name: 'Off', active: false, nextDate: '2026-11-01' })],
      T,
    );
    expect(rows.map((r) => r.item.name)).toEqual(['Z', 'A', 'B']);
    const s = sections(rows);
    expect(s.overdue).toHaveLength(1);
    expect(s.later).toHaveLength(2);
    expect(counts(rows)).toEqual({ overdue: 1, today: 0, soon: 0, due: 1 });
  });
  test('empty', () => {
    expect(agenda([], T)).toEqual([]);
    expect(counts([])).toEqual({ overdue: 0, today: 0, soon: 0, due: 0 });
  });
});

describe('done / skip', () => {
  test('fromDone: one interval from today, even when late', () => {
    const it = item({ every: { n: 1, unit: 'week' }, fromDone: true, nextDate: '2026-12-01' });
    expect(doneNext(it, T)).toEqual({ nextDate: '2026-12-14', active: true });
  });
  test('fromDone month cadence re-anchors to the day done', () => {
    const it = item({ every: { n: 2, unit: 'month' }, fromDone: true, nextDate: '2026-12-01', anchorDay: 1 });
    expect(doneNext(it, T)).toEqual({ nextDate: '2027-02-07', active: true, anchorDay: 7 });
  });
  test('schedule: catches up past today, keeping the anchor day', () => {
    const it = item({ every: { n: 1, unit: 'month' }, nextDate: '2026-09-30', anchorDay: 31 });
    // Sep 30 → Oct 31 → Nov 30 → Dec 31 (first after Dec 7).
    expect(doneNext(it, T)).toEqual({ nextDate: '2026-12-31', active: true, anchorDay: 31 });
  });
  test('schedule: done early still moves on one step', () => {
    const it = item({ every: { n: 6, unit: 'month' }, nextDate: '2026-12-10' });
    expect(doneNext(it, T)).toEqual({ nextDate: '2027-06-10', active: true, anchorDay: 10 });
  });
  test('schedule: done on the day', () => {
    const it = item({ every: { n: 1, unit: 'year' }, nextDate: T, anchorDay: 7 });
    expect(doneNext(it, T).nextDate).toBe('2027-12-07');
  });
  test('leap day yearly renewal stays on month end', () => {
    const it = item({ every: { n: 1, unit: 'year' }, nextDate: '2028-02-29', anchorDay: 29 });
    expect(doneNext(it, '2028-02-29').nextDate).toBe('2029-02-28');
    expect(doneNext({ ...it, nextDate: '2029-02-28' }, '2029-03-01').nextDate).toBe('2030-02-28');
    expect(doneNext({ ...it, nextDate: '2031-02-28' }, '2031-02-28').nextDate).toBe('2032-02-29');
  });
  test('one-off retires', () => {
    expect(doneNext(item({ nextDate: '2027-05-01' }), T)).toEqual({ nextDate: '2027-05-01', active: false });
    expect(skipNext(item(), T)).toBeUndefined();
    expect(canSkip(item())).toBe(false);
  });
  test('skip: next scheduled occurrence after today, also for fromDone', () => {
    const it = item({ every: { n: 1, unit: 'week' }, fromDone: true, nextDate: '2026-11-20' });
    // Nov 20 → 27 → Dec 4 → Dec 11.
    expect(skipNext(it, T)).toEqual({ nextDate: '2026-12-11', active: true });
    expect(canSkip(it)).toBe(true);
  });
  test('skip a future occurrence steps once', () => {
    const it = item({ every: { n: 2, unit: 'week' }, nextDate: '2026-12-10' });
    expect(skipNext(it, T)?.nextDate).toBe('2026-12-24');
  });
  test('done at midnight boundary: done on the 31st late evening counts that day', () => {
    const it = item({ every: { n: 1, unit: 'day' }, fromDone: true, nextDate: '2026-12-31' });
    expect(doneNext(it, '2026-12-31').nextDate).toBe('2027-01-01');
  });
});

describe('newItem', () => {
  test('anchors month/year cadences, trims, drops empties', () => {
    const it = newItem({ name: '  Filter ', kind: 'chore', every: { n: 2.4, unit: 'month' }, nextDate: '2027-01-31', fromDone: true, notes: '  ' }, 'x', 5);
    expect(it).toEqual({ id: 'x', name: 'Filter', kind: 'chore', every: { n: 2, unit: 'month' }, nextDate: '2027-01-31', anchorDay: 31, fromDone: true, active: true, createdAt: 5 });
  });
  test('one-off ignores fromDone, no anchor', () => {
    const it = newItem({ name: 'Passport', kind: 'admin', nextDate: '2027-05-01', fromDone: true, remindDays: 180 }, 'p', 1);
    expect(it.fromDone).toBeUndefined();
    expect(it.anchorDay).toBeUndefined();
    expect(it.remindDays).toBe(180);
  });
  test('anchorFor', () => {
    expect(anchorFor({ n: 1, unit: 'week' }, '2026-12-31')).toBeUndefined();
    expect(anchorFor({ n: 1, unit: 'year' }, '2026-12-31')).toBe(31);
    expect(anchorFor(undefined, '2026-12-31')).toBeUndefined();
  });
});

describe('labels', () => {
  test('dueLabel', () => {
    expect(dueLabel({ state: 'overdue', days: -1 })).toBe('1 day late');
    expect(dueLabel({ state: 'overdue', days: -3 })).toBe('3 days late');
    expect(dueLabel({ state: 'today', days: 0 })).toBe('Due today');
    expect(dueLabel({ state: 'soon', days: 1 })).toBe('Tomorrow');
    expect(dueLabel({ state: 'later', days: 12 })).toBe('In 12 days');
    expect(dueLabel({ state: 'later', days: 150 })).toBe('In 5 months');
  });
  test('spans', () => {
    expect(spanLabel(34)).toBe('34 days');
    expect(spanLabel(49)).toBe('7 weeks');
    expect(spanLabel(400)).toBe('13 months');
    expect(spanLabel(800)).toBe('2 years');
    expect(inLabel(0)).toBe('today');
    expect(inLabel(1)).toBe('tomorrow');
  });
});

describe('warn, card, urgency', () => {
  test('warn when > 7 days late', () => {
    expect(needsWarn(agenda([item({ nextDate: '2026-11-30' })], T))).toBe(false);
    expect(needsWarn(agenda([item({ nextDate: '2026-11-29' })], T))).toBe(true);
  });
  test('warn when admin in remind window and under 14 days', () => {
    expect(needsWarn(agenda([item({ kind: 'admin', nextDate: '2026-12-20' })], T))).toBe(true);
    expect(needsWarn(agenda([item({ kind: 'admin', nextDate: '2026-12-21' })], T))).toBe(false);
    expect(needsWarn(agenda([item({ kind: 'admin', nextDate: '2026-12-10', remindDays: 0 })], T))).toBe(false);
    expect(needsWarn(agenda([item({ kind: 'chore', nextDate: '2026-12-10', remindDays: 30 })], T))).toBe(false);
  });
  test('card: calm', () => {
    const c = cardInfo(agenda([item({ name: 'Car service', nextDate: '2026-12-19' }), item({ name: 'Later', nextDate: '2027-02-01' })], T));
    expect(c).toMatchObject({ hero: 'All done', sub: 'Next: Car service in 12 days', done: true, warn: false });
    expect(cardInfo([])).toMatchObject({ hero: 'All done', sub: 'Nothing scheduled', done: true });
  });
  test('card: one due today / late', () => {
    const today = cardInfo(agenda([item({ name: 'Filter' }), item({ name: 'Fridge', nextDate: '2026-12-08' })], T));
    expect(today).toMatchObject({ hero: 'Filter', label: 'due', sub: 'Then: Fridge tomorrow', done: false });
    const late = cardInfo(agenda([item({ name: 'Plants', nextDate: '2026-12-05' })], T));
    expect(late).toMatchObject({ hero: 'Plants', label: '· 2 days late', sub: 'Nothing else scheduled' });
    expect(cardInfo(agenda([item({ name: 'Plants', nextDate: '2026-12-06' })], T)).label).toBe('· 1 day late');
  });
  test('card: several due, most late first', () => {
    const c = cardInfo(agenda([item({ name: 'Filter' }), item({ name: 'Plants', nextDate: '2026-12-05' }), item({ name: 'Sheets', nextDate: '2026-12-06' })], T));
    expect(c).toMatchObject({ hero: '3 things due', sub: 'Plants, Sheets, Filter', done: false });
  });
  test('nameList caps', () => {
    const rows = agenda(['A', 'B', 'C', 'D', 'E'].map((name) => item({ name })), T);
    expect(nameList(rows)).toBe('A, B, C +2');
  });
  test('urgency', () => {
    expect(urgencyOf([])).toBe(0);
    expect(urgencyOf(agenda([item()], T))).toBe(50);
    expect(urgencyOf(agenda([item({ nextDate: '2026-12-06' })], T))).toBe(70);
    expect(urgencyOf(agenda([item({ nextDate: '2026-11-01' })], T))).toBe(80);
    expect(urgencyOf(agenda([item({ kind: 'admin', nextDate: '2026-12-12' })], T))).toBe(30);
  });
});

describe('presets', () => {
  test('ten presets with the spec cadences', () => {
    expect(PRESETS).toHaveLength(10);
    const byId = Object.fromEntries(PRESETS.map((p) => [p.id, p]));
    expect(byId.filter?.every).toEqual({ n: 2, unit: 'month' });
    expect(byId.passport).toMatchObject({ kind: 'admin', remindDays: 180 });
    expect(byId.passport?.every).toBeUndefined();
    expect(byId.insurance).toMatchObject({ kind: 'admin', every: { n: 1, unit: 'year' }, remindDays: 30 });
  });
  test('default dates and drafts', () => {
    expect(defaultDate({ every: { n: 1, unit: 'week' } }, T)).toBe('2026-12-14');
    expect(defaultDate({}, T)).toBe('2027-12-07');
    const d = presetDraft(PRESETS[0]!, T);
    expect(d).toEqual({ name: 'Replace water filter', kind: 'chore', icon: 'filter', nextDate: '2027-02-07', every: { n: 2, unit: 'month' }, fromDone: true });
    // Drafts don't share the preset's cadence object.
    d.every!.n = 9;
    expect(PRESETS[0]!.every!.n).toBe(2);
  });
});
