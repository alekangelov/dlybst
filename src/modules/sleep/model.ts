import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useToday } from '../../core/clock';
import type { ISODate } from '../../core/dates';
import { byDate, napsByDate } from './domain/sleep';
import { summarize, type Summary } from './domain/summary';
import { DEFAULT_SETTINGS, type Nap, type Night, type SleepSettings } from './domain/types';
import { db } from './store';

export interface SleepM {
  today: ISODate;
  settings: SleepSettings;
  /** Oldest first. */
  nights: Night[];
  naps: Nap[];
  /** Nap minutes by date. */
  napMin: Map<ISODate, number>;
  s: Summary;
}

/** Live rows + everything derived from them (undefined while loading). */
export function useSleepModel(): SleepM | undefined {
  const settings = useLiveQuery(() => db.settings.get('main').then((x) => x ?? null));
  const nights = useLiveQuery(() => db.nights.toArray());
  const naps = useLiveQuery(() => db.naps.toArray());
  const today = useToday();
  return useMemo(() => {
    if (settings === undefined || !nights || !naps) return undefined;
    const st = settings ?? DEFAULT_SETTINGS;
    const sorted = byDate(nights);
    return { today, settings: st, nights: sorted, naps, napMin: napsByDate(naps), s: summarize(sorted, naps, st, today) };
  }, [settings, nights, naps, today]);
}
