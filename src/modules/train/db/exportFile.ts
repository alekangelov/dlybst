import { exportAppBackup } from '../../../core/exportFile';

/**
 * In dlybst a backup is always the whole app (every module), so module "Export backup" buttons
 * produce the same file as Settings → Data. The argument is kept for the old call sites.
 */
export async function exportBackupFile(_db?: unknown): Promise<boolean> {
  return exportAppBackup();
}
