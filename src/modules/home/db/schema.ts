import type { Dexie, EntityTable } from 'dexie';
import { openDb } from '../../../core/db';
import { prefixStores, scoped } from '../../../core/scoped';
import type { HomeSettings, Item, LogEntry } from '../domain/types';

export type HomeDB = Dexie & {
  settings: EntityTable<HomeSettings, 'id'>;
  items: EntityTable<Item, 'id'>;
  log: EntityTable<LogEntry, 'id'>;
};

export const TABLES = ['settings', 'items', 'log'] as const;
export type TableName = (typeof TABLES)[number];

export const STORES: Record<TableName, string> = {
  settings: 'id',
  items: 'id, nextDate',
  log: 'id, itemId, date',
};

/** The home module's view of the shared database (tables live as `home_*`). */
export const homeView = (db: Dexie): HomeDB => scoped<HomeDB>(db, 'home', TABLES);

/** A standalone database with only this module's tables (tests). */
export function createDb(name = 'dlybst-home'): HomeDB {
  return homeView(openDb(name, prefixStores('home', STORES)));
}
