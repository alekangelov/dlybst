import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, test } from 'vitest';
import { addDays, daysBetween } from '../../../core/dates';
import { agenda, counts } from '../domain/items';
import { cleanStreak, onTimeRate } from '../domain/history';
import { PRESETS, presetDraft } from '../domain/presets';
import { demoData } from './demo';
import { makeRepo, patchItem, type Repo } from './repo';
import { createDb } from './schema';

const T = '2026-12-07';
let repo: Repo;
let n = 0;

beforeEach(async () => {
  repo = makeRepo(createDb(`test-${n++}`));
  await repo.ensureSeeded();
});

describe('seed + setup', () => {
  test('seeds settings once, idempotent', async () => {
    await repo.ensureSeeded();
    await repo.ensureSeeded();
    expect(await repo.db.settings.toArray()).toEqual([{ id: 'main', onboarded: false }]);
  });
  test('setup adds picked presets and marks onboarded', async () => {
    await repo.completeSetup([presetDraft(PRESETS[0]!, T), presetDraft(PRESETS[7]!, T, '2027-05-01')]);
    expect((await repo.settings()).onboarded).toBe(true);
    const items = await repo.db.items.orderBy('nextDate').toArray();
    expect(items.map((i) => [i.name, i.nextDate, i.anchorDay])).toEqual([
      ['Replace water filter', '2027-02-07', 7],
      ['Passport expiry', '2027-05-01', undefined],
    ]);
  });
  test('skipping setup', async () => {
    await repo.setOnboarded();
    expect((await repo.settings()).onboarded).toBe(true);
    expect(await repo.db.items.count()).toBe(0);
  });
});

describe('done / skip / undo', () => {
  test('done a fromDone chore logs it and moves it on; undo restores', async () => {
    const it = await repo.addItem({ name: 'Plants', kind: 'chore', every: { n: 1, unit: 'week' }, fromDone: true, nextDate: '2026-12-05' });
    const r = await repo.done(it.id, T, 1);
    expect(r?.entry).toMatchObject({ itemId: it.id, date: T, due: '2026-12-05', action: 'done' });
    expect((await repo.db.items.get(it.id))?.nextDate).toBe('2026-12-14');
    await repo.undo(r!);
    expect(await repo.db.items.get(it.id)).toEqual(it);
    expect(await repo.db.log.count()).toBe(0);
  });
  test('done a one-off retires it; doing it again is a no-op', async () => {
    const it = await repo.addItem({ name: 'Passport', kind: 'admin', nextDate: '2027-01-01' });
    await repo.done(it.id, T);
    expect((await repo.db.items.get(it.id))?.active).toBe(false);
    expect(await repo.done(it.id, T)).toBeUndefined();
    expect(await repo.db.log.count()).toBe(1);
  });
  test('skip a scheduled item catches up; one-offs cannot be skipped', async () => {
    const it = await repo.addItem({ name: 'Smoke', kind: 'chore', every: { n: 1, unit: 'month' }, nextDate: '2026-10-31' });
    const r = await repo.skip(it.id, T);
    expect(r?.entry.action).toBe('skip');
    expect((await repo.db.items.get(it.id))).toMatchObject({ nextDate: '2026-12-31', anchorDay: 31 });
    const once = await repo.addItem({ name: 'ID', kind: 'admin', nextDate: '2027-01-01' });
    expect(await repo.skip(once.id, T)).toBeUndefined();
  });
  test('unknown id', async () => {
    expect(await repo.done('nope', T)).toBeUndefined();
    expect(await repo.updateItem('nope', { name: 'x' })).toBeUndefined();
  });
});

describe('edit / delete', () => {
  test('update re-anchors and can turn into a one-off', async () => {
    const it = await repo.addItem({ name: 'Fridge', kind: 'chore', every: { n: 1, unit: 'month' }, fromDone: true, nextDate: '2026-12-15' });
    expect(it.anchorDay).toBe(15);
    expect(await repo.updateItem(it.id, { nextDate: '2026-12-31' })).toMatchObject({ anchorDay: 31 });
    const once = await repo.updateItem(it.id, { every: undefined });
    expect(once?.every).toBeUndefined();
    expect(once?.fromDone).toBeUndefined();
    expect(once?.anchorDay).toBeUndefined();
  });
  test('patchItem keeps the name when blank, drops empty notes', () => {
    const it = { id: 'a', name: 'A', kind: 'chore' as const, nextDate: T, active: true, createdAt: 0, notes: 'x' };
    expect(patchItem(it, { name: '  ', notes: ' ' })).toEqual({ id: 'a', name: 'A', kind: 'chore', nextDate: T, active: true, createdAt: 0 });
  });
  test('delete removes the item and its history', async () => {
    const it = await repo.addItem({ name: 'Plants', kind: 'chore', every: { n: 1, unit: 'week' }, nextDate: T });
    await repo.done(it.id, T);
    await repo.deleteItem(it.id);
    expect(await repo.db.items.count()).toBe(0);
    expect(await repo.db.log.count()).toBe(0);
  });
});

describe('demo + wipe', () => {
  test('demo: onboarded, ~10 items, one overdue, one due today, passport ~5 months, history ≥ 21 days', async () => {
    await repo.loadDemo(T, Date.now());
    expect((await repo.settings()).onboarded).toBe(true);
    const items = await repo.db.items.toArray();
    const log = await repo.db.log.orderBy('date').toArray();
    expect(items.length).toBeGreaterThanOrEqual(9);
    const rows = agenda(items, T);
    expect(counts(rows)).toMatchObject({ overdue: 1, today: 1 });
    const passport = items.find((i) => i.name === 'Passport expiry')!;
    expect(daysBetween(T, passport.nextDate)).toBeGreaterThan(140);
    expect(passport.every).toBeUndefined();
    expect(daysBetween(log[0]!.date, T)).toBeGreaterThanOrEqual(60);
    expect(log.every((e) => e.date < T && e.date >= addDays(T, -72))).toBe(true);
    expect(log.some((e) => e.action === 'skip')).toBe(true);
    expect(onTimeRate(log).total).toBeGreaterThanOrEqual(15);
    expect(cleanStreak(items, log, T)).toBe(0); // plants are overdue
  });
  test('demo is deterministic', () => {
    expect(demoData(T, 1e13)).toEqual(demoData(T, 1e13));
  });
  test('wipe clears and reseeds', async () => {
    await repo.loadDemo(T);
    await repo.wipe();
    expect(await repo.db.items.count()).toBe(0);
    expect(await repo.db.log.count()).toBe(0);
    expect((await repo.settings()).onboarded).toBe(false);
  });
});
