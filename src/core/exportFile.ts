import { appDb } from './appDb';
import { exportAll, shareJson } from './backup';

/** Exports the whole-app backup (every module) and stamps the app's `lastBackupAt`. False if cancelled. */
export async function exportAppBackup(): Promise<boolean> {
  const ok = await shareJson('dlybst-backup', await exportAll(appDb));
  if (ok) await appDb.settings.update('app', { lastBackupAt: Date.now() });
  return ok;
}
