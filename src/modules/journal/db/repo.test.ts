import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, test } from 'vitest';
import { addDays, weekdayMon } from '../../../core/dates';
import { currentStreak, onThisDay, indexByDate } from '../domain/stats';
import { demoEntries } from './demo';
import { makeRepo, type Repo } from './repo';
import { createDb } from './schema';

let repo: Repo;
let n = 0;
const TODAY = '2026-12-07';

beforeEach(async () => {
  repo = makeRepo(createDb(`test-${n++}`));
  await repo.ensureSeeded();
});

describe('seed', () => {
  test('creates settings once', async () => {
    await repo.updateSettings({ prompts: false });
    await repo.ensureSeeded();
    expect(await repo.settings()).toEqual({ id: 'main', onboarded: false, prompts: false });
  });
});

describe('entries', () => {
  test('save cleans, marks onboarded, and returns nothing the first time', async () => {
    const prev = await repo.saveEntry(TODAY, { text: '  Long walk\nby the river ', mood: 4, tags: ['#Outdoors', 'outdoors', ''] }, 1000);
    expect(prev).toBeUndefined();
    expect(await repo.db.entries.get(TODAY)).toEqual({ date: TODAY, text: 'Long walk by the river', mood: 4, tags: ['outdoors'], updatedAt: 1000 });
    expect((await repo.settings()).onboarded).toBe(true);
  });
  test('saving the same day again updates the one entry', async () => {
    await repo.saveEntry(TODAY, { text: 'First', mood: 3, tags: [] });
    const prev = await repo.saveEntry(TODAY, { text: 'Second', tags: ['work'] }, 2000);
    expect(prev?.text).toBe('First');
    expect(await repo.db.entries.count()).toBe(1);
    const e = await repo.db.entries.get(TODAY);
    expect(e).toEqual({ date: TODAY, text: 'Second', tags: ['work'], updatedAt: 2000 });
  });
  test('mood alone is enough', async () => {
    await repo.saveEntry(TODAY, { text: ' ', mood: 2, tags: [] });
    expect((await repo.db.entries.get(TODAY))?.mood).toBe(2);
  });
  test('an empty draft deletes the day, and does nothing on an empty day', async () => {
    await repo.saveEntry(TODAY, { text: 'x', tags: [] });
    const prev = await repo.saveEntry(TODAY, { text: '', tags: ['work'] });
    expect(prev?.text).toBe('x');
    expect(await repo.db.entries.count()).toBe(0);
    expect(await repo.saveEntry('2026-12-01', { text: '', tags: [] })).toBeUndefined();
    expect((await repo.settings()).onboarded).toBe(true);
  });
  test('ignores an invalid mood', async () => {
    await repo.saveEntry(TODAY, { text: 'x', mood: 9 as never, tags: [] });
    expect((await repo.db.entries.get(TODAY))?.mood).toBeUndefined();
  });
  test('restore undoes a save and a delete', async () => {
    const first = await repo.saveEntry(TODAY, { text: 'one', tags: [] });
    await repo.restoreEntry(TODAY, first);
    expect(await repo.db.entries.count()).toBe(0);
    await repo.saveEntry(TODAY, { text: 'one', tags: [] });
    const prev = await repo.deleteEntry(TODAY);
    await repo.restoreEntry(TODAY, prev);
    expect((await repo.db.entries.get(TODAY))?.text).toBe('one');
  });
});

describe('demo + wipe', () => {
  test('demo fills ~70 days, onboarded, idempotent', async () => {
    await repo.loadDemo(TODAY, 0);
    const count = await repo.db.entries.count();
    expect(count).toBeGreaterThan(52);
    expect(count).toBeLessThan(72);
    expect((await repo.settings()).onboarded).toBe(true);
    await repo.loadDemo(TODAY, 0);
    expect(await repo.db.entries.count()).toBe(count);
  });
  test('wipe clears entries and re-seeds settings', async () => {
    await repo.loadDemo(TODAY, 0);
    await repo.updateSettings({ prompts: false });
    await repo.wipe();
    expect(await repo.db.entries.count()).toBe(0);
    expect(await repo.settings()).toEqual({ id: 'main', onboarded: false, prompts: true });
  });
});

describe('demo data', () => {
  const list = demoEntries(TODAY, 0);
  test('deterministic', () => expect(demoEntries(TODAY, 0)).toEqual(list));
  test('leaves today open, has a streak and an "on this day"', () => {
    const byDate = indexByDate(list);
    expect(byDate.has(TODAY)).toBe(false);
    expect(currentStreak(new Set(byDate.keys()), TODAY)).toBeGreaterThanOrEqual(12);
    expect(onThisDay(byDate, TODAY)[0]).toMatchObject({ label: '1 year ago' });
  });
  test('~85% of the last 70 days, moods 2–5, weekends higher', () => {
    const recent = list.filter((e) => e.date >= addDays(TODAY, -70));
    expect(recent.length / 70).toBeGreaterThan(0.75);
    expect(recent.length / 70).toBeLessThan(0.95);
    const moods = recent.filter((e) => e.mood !== undefined);
    expect(moods.every((e) => e.mood! >= 2 && e.mood! <= 5)).toBe(true);
    const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
    const we = avg(moods.filter((e) => weekdayMon(e.date) >= 5).map((e) => e.mood!));
    const wd = avg(moods.filter((e) => weekdayMon(e.date) < 5).map((e) => e.mood!));
    expect(we).toBeGreaterThan(wd);
    const tags = new Set(recent.flatMap((e) => e.tags));
    for (const t of ['work', 'family', 'gym', 'outdoors']) expect(tags.has(t)).toBe(true);
  });
});
