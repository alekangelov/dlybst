import type { Dexie, EntityTable } from 'dexie';
import { openDb } from '../../../core/db';
import { prefixStores, scoped } from '../../../core/scoped';
import type { Contact, Person } from '../domain/types';

export interface PeopleSettings {
  id: 'main';
  onboarded: boolean;
  /** Birthdays show up this many days ahead. */
  birthdayLeadDays: number;
}

export type PeopleDB = Dexie & {
  settings: EntityTable<PeopleSettings, 'id'>;
  people: EntityTable<Person, 'id'>;
  contacts: EntityTable<Contact, 'id'>;
};

export const TABLES = ['settings', 'people', 'contacts'] as const;
export type TableName = (typeof TABLES)[number];

export const STORES: Record<TableName, string> = {
  settings: 'id',
  people: 'id, name',
  contacts: 'id, personId, date',
};

/** The people module's view of the shared database (tables live as `people_*`). */
export const peopleView = (db: Dexie): PeopleDB => scoped<PeopleDB>(db, 'people', TABLES);

/** A standalone database with only this module's tables (tests). */
export function createDb(name = 'dlybst-people'): PeopleDB {
  return peopleView(openDb(name, prefixStores('people', STORES)));
}
