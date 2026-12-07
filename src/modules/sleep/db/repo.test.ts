import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, test } from 'vitest';
import { resolveNight } from '../domain/time';
import { makeRepo, type Repo } from './repo';
import { createDb } from './schema';
import { durationMin } from '../domain/sleep';

let repo: Repo;
let n = 0;

beforeEach(async () => {
  repo = makeRepo(createDb(`test-${n++}`));
  await repo.ensureSeeded();
});

const at = (date: string, bed: number, wake: number) => ({ date, ...resolveNight(date, bed, wake) });

describe('settings', () => {
  test('seeds defaults once', async () => {
    await repo.updateSettings({ targetMin: 450 });
    await repo.ensureSeeded();
    expect(await repo.settings()).toEqual({ id: 'main', onboarded: false, targetMin: 450, latencyMin: 15 });
    expect(await repo.db.settings.count()).toBe(1);
  });
  test('finishSetup marks onboarded', async () => {
    await repo.finishSetup({ targetMin: 510 });
    expect(await repo.settings()).toMatchObject({ onboarded: true, targetMin: 510, latencyMin: 15 });
  });
  test('skip keeps defaults', async () => {
    await repo.finishSetup();
    expect(await repo.settings()).toMatchObject({ onboarded: true, targetMin: 480 });
  });
});

describe('nights', () => {
  test('save, then a second save for the same date replaces it', async () => {
    const a = await repo.saveNight({ ...at('2026-12-07', 1380, 420), quality: 4 }, 1);
    expect(a.replaced).toEqual([]);
    const b = await repo.saveNight(at('2026-12-07', 1410, 420), 2);
    expect(b.night.id).toBe(a.night.id);
    expect(b.night.createdAt).toBe(1);
    expect(b.night.quality).toBeUndefined();
    expect(b.replaced).toEqual([a.night]);
    const all = await repo.db.nights.toArray();
    expect(all).toHaveLength(1);
    expect(durationMin(all[0]!)).toBe(450);
  });
  test('undo restores the replaced night', async () => {
    const a = await repo.saveNight(at('2026-12-07', 1380, 420));
    const b = await repo.saveNight(at('2026-12-07', 0, 420));
    await repo.undoSave(b);
    expect(await repo.db.nights.toArray()).toEqual([a.night]);
  });
  test('undo of a fresh save removes it', async () => {
    const a = await repo.saveNight(at('2026-12-07', 1380, 420));
    await repo.undoSave(a);
    expect(await repo.db.nights.count()).toBe(0);
  });
  test('moving a night onto another date replaces that night', async () => {
    const a = await repo.saveNight(at('2026-12-06', 1380, 420));
    const b = await repo.saveNight(at('2026-12-07', 1380, 420));
    const r = await repo.saveNight({ id: a.night.id, ...at('2026-12-07', 1350, 420) });
    expect(r.replaced.map((x) => x.id).sort()).toEqual([a.night.id, b.night.id].sort());
    const all = await repo.db.nights.toArray();
    expect(all.map((x) => [x.id, x.date])).toEqual([[a.night.id, '2026-12-07']]);
    await repo.undoSave(r);
    expect((await repo.db.nights.orderBy('date').toArray()).map((x) => x.date)).toEqual(['2026-12-06', '2026-12-07']);
  });
  test('rejects impossible nights and bad quality', async () => {
    await expect(repo.saveNight({ date: '2026-12-07', bedAt: 10, wakeAt: 10 })).rejects.toThrow();
    await expect(repo.saveNight({ ...at('2026-12-07', 1380, 420), quality: 6 })).rejects.toThrow();
  });
  test('delete and restore', async () => {
    const a = await repo.saveNight(at('2026-12-07', 1380, 420));
    const gone = await repo.deleteNight(a.night.id);
    expect(gone).toEqual(a.night);
    expect(await repo.db.nights.count()).toBe(0);
    await repo.restoreNights([gone!]);
    expect(await repo.db.nights.count()).toBe(1);
    expect(await repo.deleteNight('nope')).toBeUndefined();
  });
});

describe('naps', () => {
  test('setNap replaces the day total; 0 removes', async () => {
    await repo.setNap('2026-12-07', 20);
    await repo.setNap('2026-12-07', 45);
    expect(await repo.napMinutes('2026-12-07')).toBe(45);
    expect(await repo.db.naps.count()).toBe(1);
    await repo.setNap('2026-12-07', 0);
    expect(await repo.napMinutes('2026-12-07')).toBe(0);
  });
});

describe('demo and wipe', () => {
  test('demo is onboarded, ~70 nights, deterministic, believable', async () => {
    const now = new Date(2026, 11, 7, 9, 0).getTime();
    await repo.loadDemo('2026-12-07', now);
    const nights = await repo.db.nights.toArray();
    expect(nights.length).toBeGreaterThan(60);
    expect(nights.length).toBeLessThanOrEqual(71);
    expect(await repo.settings()).toMatchObject({ onboarded: true, targetMin: 465 });
    expect(new Set(nights.map((x) => x.date)).size).toBe(nights.length);
    for (const x of nights) {
      const d = durationMin(x);
      expect(d).toBeGreaterThan(4 * 60);
      expect(d).toBeLessThan(11 * 60);
      expect(x.wakeAt).toBeLessThanOrEqual(now);
    }
    expect(await repo.db.naps.count()).toBeGreaterThan(0);
    const again = makeRepo(createDb(`test-${n++}`));
    await again.loadDemo('2026-12-07', now);
    expect(await again.db.nights.orderBy('id').toArray()).toEqual(await repo.db.nights.orderBy('id').toArray());
  });
  test('demo early in the morning skips tonight', async () => {
    await repo.loadDemo('2026-12-07', new Date(2026, 11, 7, 3, 0).getTime());
    expect(await repo.db.nights.where('date').equals('2026-12-07').count()).toBe(0);
  });
  test('wipe clears and reseeds', async () => {
    await repo.loadDemo('2026-12-07', new Date(2026, 11, 7, 9, 0).getTime());
    await repo.wipe();
    expect(await repo.db.nights.count()).toBe(0);
    expect(await repo.db.naps.count()).toBe(0);
    expect((await repo.settings()).onboarded).toBe(false);
  });
});
