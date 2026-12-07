import { appDb } from '../../core/appDb';
import { makeRepo } from './db/repo';
import { homeView } from './db/schema';

export const db = homeView(appDb);
export const repo = makeRepo(db);
