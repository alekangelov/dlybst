import { appDb } from '../../core/appDb';
import { moneyView } from './db/schema';
import { makeRepo } from './db/repo';

export const db = moneyView(appDb);
export const repo = makeRepo(db);
