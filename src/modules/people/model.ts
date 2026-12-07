import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useToday } from '../../core/clock';
import { defaultSettings } from './db/repo';
import { derive, type PeopleModel } from './domain/derive';
import { db } from './store';

export type { PeopleModel };

/** Live people data + everything derived from it. Undefined while loading. */
export function usePeopleModel(): PeopleModel | undefined {
  // `null` = loaded but missing (first boot before seeding), so the model still resolves.
  const settings = useLiveQuery(async () => (await db.settings.get('main')) ?? null);
  const people = useLiveQuery(() => db.people.toArray());
  const contacts = useLiveQuery(() => db.contacts.toArray());
  const today = useToday();
  return useMemo(() => {
    if (settings === undefined || !people || !contacts) return undefined;
    return derive(settings ?? defaultSettings(), people, contacts, today);
  }, [settings, people, contacts, today]);
}
