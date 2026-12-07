import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useToday } from '../../core/clock';
import type { ISODate } from '../../core/dates';
import { bestStreak, cleanStreak, doneByDay, firstLogDay, onTimeRate, type Rate, weekScore, type WeekScore } from './domain/history';
import { agenda, counts, type Counts, type Row } from './domain/items';
import { cardInfo, type CardInfo, urgencyOf } from './domain/summary';
import type { HomeSettings, Item, LogEntry } from './domain/types';
import { db } from './store';

export interface HomeModel {
  today: ISODate;
  settings: HomeSettings;
  /** All items, including retired one-offs. */
  items: Item[];
  /** Done/skip history, oldest first. */
  log: LogEntry[];
  /** Active items with status, most urgent first. */
  rows: Row[];
  counts: Counts;
  card: CardInfo;
  urgency: number;
  /** Days in a row with nothing overdue (ending today). */
  streak: number;
  best: number;
  onTime: Rate;
  week: WeekScore;
  doneByDay: Map<ISODate, number>;
  firstLog?: ISODate;
}

export function useHomeModel(): HomeModel | undefined {
  // One query so settings, items and log arrive together (no "Set up" flash while loading).
  const data = useLiveQuery(async () => {
    const [settings, items, log] = await Promise.all([db.settings.get('main'), db.items.toArray(), db.log.orderBy('date').toArray()]);
    return { settings, items, log };
  });
  const today = useToday();
  return useMemo(() => {
    if (!data) return undefined;
    const { settings, items, log } = data;
    const rows = agenda(items, today);
    const firstLog = firstLogDay(log);
    return {
      today,
      settings: settings ?? { id: 'main', onboarded: false },
      items,
      log,
      rows,
      counts: counts(rows),
      card: cardInfo(rows),
      urgency: urgencyOf(rows),
      streak: cleanStreak(items, log, today),
      best: bestStreak(items, log, today),
      onTime: onTimeRate(log),
      week: weekScore(items, log, today),
      doneByDay: doneByDay(log),
      ...(firstLog ? { firstLog } : {}),
    };
  }, [data, today]);
}
