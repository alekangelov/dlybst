import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { ALL_STORES } from '../modules/stores';
import { backupDue, exportAll, importAll, parseAll } from './backup';
import { defaultAppSettings, openDb } from './db';
import { makeRepo } from '../modules/money/db/repo';
import { moneyView } from '../modules/money/db/schema';

let n = 0;

describe('app backup', () => {
  it('round-trips every table', async () => {
    const db = openDb(`bk-${n++}`, ALL_STORES);
    await db.settings.put(defaultAppSettings(['money']));
    const money = makeRepo(moneyView(db));
    await money.ensureSeeded('2026-12-01');
    const file = await exportAll(db);
    expect(file.data.settings).toHaveLength(1);
    expect(file.data.money_categories!.length).toBeGreaterThan(3);

    const other = openDb(`bk-${n++}`, ALL_STORES);
    await importAll(other, parseAll(JSON.stringify(file)));
    expect(await other.table('money_categories').count()).toBe(file.data.money_categories!.length);
    expect((await other.settings.get('app'))?.enabled).toEqual(['money']);
  });

  it('rejects other files with a readable error', () => {
    expect(() => parseAll('nope')).toThrow('Not a JSON file');
    expect(() => parseAll(JSON.stringify({ app: 'bdgt' }))).toThrow('Import bdgt backup');
    expect(() => parseAll(JSON.stringify({ app: 'dlybst', schema: 1, data: { settings: [] } }))).toThrow('settings');
  });

  it('nudges after two weeks', () => {
    const now = Date.UTC(2026, 0, 30);
    expect(backupDue(undefined, false, now)).toBe(false);
    expect(backupDue(undefined, true, now)).toBe(true);
    expect(backupDue(now - 13 * 86_400_000, true, now)).toBe(false);
    expect(backupDue(now - 14 * 86_400_000, true, now)).toBe(true);
  });
});
