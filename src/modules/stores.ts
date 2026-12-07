import { prefixStores } from '../core/scoped';
import { STORES as money } from './money/db/schema';
import { STORES as home } from './home/db/schema';
import { STORES as journal } from './journal/db/schema';
import { STORES as people } from './people/db/schema';
import { STORES as sleep } from './sleep/db/schema';
import { STORES as train } from './train/db/schema';

/** Every module's tables, prefixed, for the one shared database. */
export const ALL_STORES: Record<string, string> = {
  ...prefixStores('money', money),
  ...prefixStores('train', train),
  ...prefixStores('sleep', sleep),
  ...prefixStores('people', people),
  ...prefixStores('home', home),
  ...prefixStores('journal', journal),
};
