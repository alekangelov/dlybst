import type { Dexie, EntityTable } from 'dexie';
import { openDb } from '../../../core/db';
import { prefixStores, scoped } from '../../../core/scoped';
import type { Nap, Night, SleepSettings } from '../domain/types';

export type { Nap, Night, SleepSettings } from '../domain/types';

export type SleepDB = Dexie & {
  settings: EntityTable<SleepSettings, 'id'>;
  nights: EntityTable<Night, 'id'>;
  naps: EntityTable<Nap, 'id'>;
};

export const TABLES = ['settings', 'nights', 'naps'] as const;
export type TableName = (typeof TABLES)[number];

export const STORES: Record<TableName, string> = {
  settings: 'id',
  nights: 'id, date',
  naps: 'id, date',
};

/** The sleep module's view of the shared database (tables live as `sleep_*`). */
export const sleepView = (db: Dexie): SleepDB => scoped<SleepDB>(db, 'sleep', TABLES);

/** A standalone database with only this module's tables (tests). */
export function createDb(name = 'dlybst-sleep'): SleepDB {
  return sleepView(openDb(name, prefixStores('sleep', STORES)));
}
