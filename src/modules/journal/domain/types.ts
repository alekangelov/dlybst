import type { ISODate } from '../../../core/dates';

export type { ISODate } from '../../../core/dates';

export type Mood = 1 | 2 | 3 | 4 | 5;

/** One line for one day. The date is the primary key: a day has at most one entry. */
export interface Entry {
  date: ISODate;
  /** One line (newlines are collapsed). Soft limit `TEXT_SOFT_LIMIT`. */
  text: string;
  mood?: Mood;
  /** Normalised (lowercase, no '#'), unique. */
  tags: string[];
  updatedAt: number;
}

export interface JournalSettings {
  id: 'main';
  /** Set on the first entry (journal needs no setup). */
  onboarded: boolean;
  /** Show the daily prompt on Today and in the editor. */
  prompts: boolean;
}

export const TEXT_SOFT_LIMIT = 280;
/** Hard cap so a paste can't store an essay. */
export const TEXT_HARD_LIMIT = 1000;
