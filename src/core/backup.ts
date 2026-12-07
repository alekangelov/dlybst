import type { Dexie } from 'dexie';
import { toISO } from './dates';

export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: 'dlybst';
  schema: number;
  exportedAt: string;
  /** Every table of the database, by full name (`settings`, `money_transactions`, …). */
  data: Record<string, unknown[]>;
}

export async function exportAll(db: Dexie, now = new Date()): Promise<BackupFile> {
  const data: Record<string, unknown[]> = {};
  for (const t of db.tables) data[t.name] = await t.toArray();
  return { app: 'dlybst', schema: BACKUP_VERSION, exportedAt: now.toISOString(), data };
}

/** Parses and validates a backup. Throws with a readable message when invalid. */
export function parseAll(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Not a JSON file');
  }
  const f = raw as Omit<Partial<BackupFile>, 'app'> & { app?: string };
  if (f?.app === 'bdgt' || f?.app === 'wrk') throw new Error(`This is a ${f.app} backup: use “Import ${f.app} backup”`);
  if (!f || f.app !== 'dlybst') throw new Error('Not a dlybst backup');
  if (typeof f.schema !== 'number' || f.schema > BACKUP_VERSION) throw new Error(`Unsupported backup version ${String(f.schema)}`);
  if (!f.data || typeof f.data !== 'object') throw new Error('Backup has no data');
  for (const [k, v] of Object.entries(f.data)) if (!Array.isArray(v)) throw new Error(`Backup table "${k}" is invalid`);
  const app = (f.data.settings ?? []) as { id?: string }[];
  if (!app.some((s) => s.id === 'app')) throw new Error('Backup settings are invalid');
  for (const tx of (f.data.money_transactions ?? []) as { amount?: unknown }[]) {
    if (!Number.isInteger(tx.amount)) throw new Error('Backup has a non-integer amount');
  }
  return f as BackupFile;
}

/** Replaces all data with the backup, atomically. Tables the backup doesn't know (newer modules) are emptied. */
export async function importAll(db: Dexie, file: BackupFile): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      await t.clear();
      const rows = file.data[t.name];
      if (rows?.length) await t.bulkPut(rows);
    }
  });
}

/** Shares (iOS) or downloads a JSON file. Returns false if the user cancelled the share sheet. */
export async function shareJson(prefix: string, data: unknown): Promise<boolean> {
  const name = `${prefix}-${toISO(new Date())}.json`;
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return false;
    throw e;
  }
  return true;
}

/** Days since the last backup, or undefined if never. */
export const daysSinceBackup = (lastBackupAt: number | undefined, now = Date.now()) =>
  lastBackupAt === undefined ? undefined : Math.floor((now - lastBackupAt) / 86_400_000);

/** Nudge after 14 days without a backup (or never), once there's something worth keeping. */
export const backupDue = (lastBackupAt: number | undefined, hasData: boolean, now = Date.now()) =>
  hasData && (lastBackupAt === undefined || (daysSinceBackup(lastBackupAt, now) ?? 0) >= 14);
