// Writes bdgt- and wrk-format backups (from the ported modules' own exporters, with demo data) for import tests.
//   bun scripts/make-legacy-backups.ts <outDir>
import 'fake-indexeddb/auto';
const { writeFileSync } = await import('node:fs');
const { exportData: exportMoney } = await import('../src/modules/money/db/backup');
const { makeRepo: moneyRepo } = await import('../src/modules/money/db/repo');
const { createDb: moneyDb } = await import('../src/modules/money/db/schema');
const { exportData: exportTrain } = await import('../src/modules/train/db/backup');
const { makeRepo: trainRepo } = await import('../src/modules/train/db/repo');
const { createDb: trainDb } = await import('../src/modules/train/db/schema');

const out = process.argv[2] ?? '.playwright/qa';
const { mkdirSync } = await import('node:fs');
mkdirSync(out, { recursive: true });
const mdb = moneyDb('mk-money');
const m = moneyRepo(mdb);
await m.ensureSeeded();
await m.loadDemo();
const mb = await exportMoney(mdb);
writeFileSync(`${out}/bdgt-backup.json`, JSON.stringify(mb));
const tdb = trainDb('mk-train');
const t = trainRepo(tdb);
await t.ensureSeeded();
await t.loadDemo();
const tb = await exportTrain(tdb);
writeFileSync(`${out}/wrk-backup.json`, JSON.stringify(tb));
console.log('bdgt tx', mb.data.transactions.length, 'wrk workouts', tb.data.workouts.length, mb.app, tb.app);
