import { appDb } from '../../core/appDb';
import { makeRepo } from './db/repo';
import { peopleView } from './db/schema';

export const db = peopleView(appDb);
export const repo = makeRepo(db);
