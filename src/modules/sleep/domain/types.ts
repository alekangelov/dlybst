import type { ISODate } from '../../../core/dates';

/** One night. `date` is the local day you WOKE UP: the night belongs to that morning. */
export interface Night {
  id: string;
  date: ISODate;
  /** Epoch ms. */
  bedAt: number;
  /** Epoch ms, after bedAt. */
  wakeAt: number;
  /** 1 (awful) … 5 (great). */
  quality?: number;
  createdAt: number;
}

/** Naps on a day (total minutes). */
export interface Nap {
  id: string;
  date: ISODate;
  minutes: number;
  createdAt: number;
}

export interface SleepSettings {
  id: 'main';
  onboarded: boolean;
  /** Sleep you aim for each night, minutes. */
  targetMin: number;
  /** Minutes it takes to fall asleep (used for tonight's bedtime). */
  latencyMin: number;
}

export const DEFAULT_SETTINGS: SleepSettings = { id: 'main', onboarded: false, targetMin: 480, latencyMin: 15 };
