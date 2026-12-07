import { daysBetween, type ISODate } from '../../../core/dates';
import { durationMin, inWindow, isFreeNight, midpointMin } from './sleep';
import { circMean, mean, unwrapAround } from './time';
import type { Night } from './types';

export interface Pt {
  /** Days relative to today (0 = today, −29 = 29 days ago). */
  x: number;
  y: number;
}

export interface Side {
  nights: number;
  /** Mean duration, minutes. */
  avgMin?: number;
  /** Mean midpoint, clock minutes. */
  mid?: number;
}

export interface Trends {
  /** Hours slept per night. */
  duration: Pt[];
  /** Midpoints, unwrapped around their circular mean so the line doesn't jump at midnight (clock minutes, may be < 0 or ≥ 1440). */
  midpoint: Pt[];
  /** Work nights (waking Mon–Fri) vs free nights (waking Sat/Sun). */
  work: Side;
  free: Side;
  /** Free-night midpoint minus work-night midpoint, signed minutes (later on weekends > 0). */
  shift?: number;
  avgQuality?: number;
}

function side(ns: Night[]): Side {
  return { nights: ns.length, avgMin: mean(ns.map(durationMin)), mid: circMean(ns.map(midpointMin)) };
}

/** Chart series and weekday/weekend comparison over the `days` days ending today. */
export function trends(nights: Night[], today: ISODate, days = 30): Trends {
  const w = inWindow(nights, today, days);
  const x = (n: Night) => daysBetween(today, n.date);
  const mids = unwrapAround(w.map(midpointMin));
  const work = side(w.filter((n) => !isFreeNight(n)));
  const free = side(w.filter(isFreeNight));
  const q = w.flatMap((n) => (n.quality !== undefined ? [n.quality] : []));
  let shift: number | undefined;
  if (work.mid !== undefined && free.mid !== undefined) {
    const d = (((free.mid - work.mid) % 1440) + 1440) % 1440;
    shift = d > 720 ? d - 1440 : d;
  }
  return {
    duration: w.map((n) => ({ x: x(n), y: durationMin(n) / 60 })),
    midpoint: w.map((n, i) => ({ x: x(n), y: mids[i]! })),
    work,
    free,
    ...(shift !== undefined ? { shift } : {}),
    avgQuality: mean(q),
  };
}
