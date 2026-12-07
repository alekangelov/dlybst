import type { Dexie, EntityTable } from 'dexie';
import { openDb } from '../../../core/db';
import { prefixStores, scoped } from '../../../core/scoped';
import type { Entry, JournalSettings } from '../domain/types';

export type { Entry, JournalSettings } from '../domain/types';

export type JournalDB = Dexie & {
  settings: EntityTable<JournalSettings, 'id'>;
  entries: EntityTable<Entry, 'date'>;
};

export const TABLES = ['settings', 'entries'] as const;
export type TableName = (typeof TABLES)[number];

export const STORES: Record<TableName, string> = {
  settings: 'id',
  entries: 'date',
};

/** The journal module's view of the shared database (tables live as `journal_*`). */
export const journalView = (db: Dexie): JournalDB => scoped<JournalDB>(db, 'journal', TABLES);

/** A standalone database with only this module's tables (tests). */
export function createDb(name = 'dlybst-journal'): JournalDB {
  return journalView(openDb(name, prefixStores('journal', STORES)));
}
