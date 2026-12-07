import { ALL_STORES } from '../modules/stores';
import { openDb } from './db';

/** The app's one database. */
export const appDb = openDb('dlybst', ALL_STORES);
