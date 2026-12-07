import { appDb } from '../../core/appDb';
import { makeRepo } from './db/repo';
import { journalView } from './db/schema';

export const db = journalView(appDb);
export const repo = makeRepo(db);
