import { SCHEMA_VERSION, TABLES, type BdgtDB, type TableName } from './schema';

export interface BackupFile {
  app: 'bdgt';
  schema: number;
  exportedAt: string;
  data: Record<TableName, unknown[]>;
}

export async function exportData(db: BdgtDB, now = new Date()): Promise<BackupFile> {
  const data = {} as Record<TableName, unknown[]>;
  for (const t of TABLES) data[t] = await db.table(t).toArray();
  return { app: 'bdgt', schema: SCHEMA_VERSION, exportedAt: now.toISOString(), data };
}

/** Parses and validates a backup. Throws with a readable message when invalid. */
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Not a JSON file');
  }
  const f = raw as Partial<BackupFile>;
  if (!f || f.app !== 'bdgt') throw new Error('Not a bdgt backup');
  if (f.schema !== SCHEMA_VERSION) throw new Error(`Unsupported backup version ${String(f.schema)}`);
  if (!f.data || typeof f.data !== 'object') throw new Error('Backup has no data');
  for (const t of TABLES) if (!Array.isArray(f.data[t])) throw new Error(`Backup is missing "${t}"`);
  const settings = f.data.settings as { id?: string }[];
  if (settings.length !== 1 || settings[0]?.id !== 'main') throw new Error('Backup settings are invalid');
  for (const tx of f.data.transactions as { amount?: unknown }[]) {
    if (!Number.isInteger(tx.amount)) throw new Error('Backup has a non-integer amount');
  }
  return f as BackupFile;
}

/** Replaces all data with the backup, atomically. */
export async function importData(db: BdgtDB, file: BackupFile): Promise<void> {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear();
      await db.table(t).bulkPut(file.data[t]);
    }
  });
}
