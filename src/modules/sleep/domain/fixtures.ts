import { addDays, type ISODate } from '../../../core/dates';
import { parseClock, resolveNight } from './time';
import type { Nap, Night } from './types';

let n = 0;

/** A night waking on `date`, from "HH:MM" bed and wake times. */
export function night(date: ISODate, bed: string, wake: string, quality?: number): Night {
  const r = resolveNight(date, parseClock(bed)!, parseClock(wake)!);
  return { id: `n${n++}`, date, ...r, createdAt: r.wakeAt, ...(quality !== undefined ? { quality } : {}) };
}

export const nap = (date: ISODate, minutes: number): Nap => ({ id: `p${n++}`, date, minutes, createdAt: 0 });

/** `count` nights ending `last`, all with the same times. */
export const series = (last: ISODate, count: number, bed: string, wake: string) =>
  Array.from({ length: count }, (_, i) => night(addDays(last, -(count - 1 - i)), bed, wake));
