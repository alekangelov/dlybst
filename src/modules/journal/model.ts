import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useToday } from '../../core/clock';
import { defaultSettings } from './db/repo';
import { cardCopy, type CardCopy, milestones, type Milestone, weekScore, type WeekScore } from './domain/gamify';
import { dailyPrompt } from './domain/prompts';
import { bestStreak, currentStreak, indexByDate, type Memory, moodAverage, onThisDay } from './domain/stats';
import { recentTags } from './domain/text';
import type { Entry, ISODate, JournalSettings } from './domain/types';
import { db } from './store';

export interface JournalM {
  today: ISODate;
  settings: JournalSettings;
  /** Oldest first. */
  entries: Entry[];
  byDate: Map<ISODate, Entry>;
  todayEntry?: Entry;
  wroteToday: boolean;
  streak: number;
  best: number;
  count: number;
  /** Today's prompt (always computed; show it only when `settings.prompts`). */
  prompt: string;
  memories: Memory[];
  mood7?: number;
  mood30?: number;
  recentTags: string[];
  week?: WeekScore;
  milestones: Milestone[];
  card: CardCopy;
}

export function deriveModel(settings: JournalSettings, entries: Entry[], today: ISODate): JournalM {
  const byDate = indexByDate(entries);
  const written = new Set(byDate.keys());
  const todayEntry = byDate.get(today);
  const streak = currentStreak(written, today);
  const best = bestStreak(written, today);
  const prompt = dailyPrompt(today);
  return {
    today,
    settings,
    entries,
    byDate,
    todayEntry,
    wroteToday: !!todayEntry,
    streak,
    best,
    count: entries.filter((e) => e.date <= today).length,
    prompt,
    memories: onThisDay(byDate, today),
    mood7: moodAverage(entries, today, 7),
    mood30: moodAverage(entries, today, 30),
    recentTags: recentTags(entries, 8),
    week: weekScore(written, today),
    milestones: milestones(entries, best, today),
    card: cardCopy({ todayEntry, streak, prompt: settings.prompts ? prompt : undefined }),
  };
}

export function useJournalModel(): JournalM | undefined {
  const settings = useLiveQuery(() => db.settings.get('main'));
  const entries = useLiveQuery(() => db.entries.orderBy('date').toArray());
  const today = useToday();
  // useLiveQuery yields undefined both while loading and for a missing row: only entries gate loading.
  return useMemo(() => (entries ? deriveModel(settings ?? defaultSettings(), entries, today) : undefined), [settings, entries, today]);
}
