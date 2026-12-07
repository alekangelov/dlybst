import { Dexie, type EntityTable } from 'dexie';
import type { ModuleId } from './ids';

export interface AppSettings {
  id: 'app';
  /** Modules turned on, in default order. */
  enabled: ModuleId[];
  /** User-pinned card order on Today (ids not listed fall back to urgency). */
  pinned: ModuleId[];
  onboarded: boolean;
  lastBackupAt?: number;
  /** App-wide milestones already shown (module-prefixed ids). undefined = first run, mark silently. */
  celebrated?: { id: string; at: number }[];
  /** Share of the day's dos done, by date (0..1). Written as the day goes. */
  ringHistory: Record<string, number>;
  /** Week (Monday ISO date) whose Today insight was dismissed. */
  insightDismissed?: string;
  /** Last Add type used. */
  lastAdd?: string;
}

export type CoreDB = Dexie & { settings: EntityTable<AppSettings, 'id'> };

export const CORE_STORES = { settings: 'id' };

/**
 * One database for the whole app. Each module's tables are prefixed with its id.
 * Bump `version` (and add a new `.version(n).stores(...)`) when a module adds tables or indexes.
 */
export function openDb(name: string, stores: Record<string, string>, version = 1): CoreDB {
  const db = new Dexie(name) as CoreDB;
  db.version(version).stores({ ...CORE_STORES, ...stores });
  return db;
}

export const defaultAppSettings = (enabled: ModuleId[]): AppSettings => ({ id: 'app', enabled, pinned: [], onboarded: false, ringHistory: {} });
