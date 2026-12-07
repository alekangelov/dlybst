import { appDb } from '../../core/appDb';
import { makeRepo } from './db/repo';
import { sleepView } from './db/schema';

export const db = sleepView(appDb);
export const repo = makeRepo(db);
