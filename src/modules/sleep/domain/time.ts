import { addDays, toISO, type ISODate } from '../../../core/dates';

/** Clock times are minutes after local midnight (0 … 1439.99). */
export const DAY_MIN = 1440;

export const wrap = (min: number) => ((min % DAY_MIN) + DAY_MIN) % DAY_MIN;

/** a − b on the clock face, in (−720, 720]: 00:10 − 23:50 = +20. */
export function clockDiff(a: number, b: number): number {
  const d = wrap(a - b);
  return d > DAY_MIN / 2 ? d - DAY_MIN : d;
}

/** Local clock minutes of an instant (with seconds as a fraction). */
export function clockOf(ms: number): number {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
}

/** The instant at local clock `min` on `date` (DST-safe: built from local fields). */
export function atClock(date: ISODate, min: number): number {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const whole = Math.round(wrap(min));
  return new Date(y, m - 1, d, Math.floor(whole / 60) % 24, whole % 60).getTime();
}

/**
 * Bed and wake instants for a night that ends on `wakeDate`.
 * Bed is the last `bedMin` strictly before the wake time: 00:30 → 07:00 is the same day,
 * 23:00 → 07:00 starts the evening before (and so does bed ≥ wake on the clock).
 */
export function resolveNight(wakeDate: ISODate, bedMin: number, wakeMin: number): { bedAt: number; wakeAt: number } {
  const wakeAt = atClock(wakeDate, wakeMin);
  const bedAt = Math.round(wrap(bedMin)) < Math.round(wrap(wakeMin)) ? atClock(wakeDate, bedMin) : atClock(addDays(wakeDate, -1), bedMin);
  return { bedAt, wakeAt };
}

/** "Woke up now": the night ending at `wakeAt`, starting at the last `bedMin` before it. */
export function nightEndingAt(wakeAt: number, bedMin: number): { date: ISODate; bedAt: number; wakeAt: number } {
  const date = toISO(new Date(wakeAt));
  const wakeMin = Math.floor(clockOf(wakeAt));
  const r = resolveNight(date, bedMin, wakeMin);
  return { date, bedAt: r.bedAt, wakeAt };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 1385 → "23:05". Wraps around midnight. */
export function fmtClock(min: number): string {
  const m = Math.round(wrap(min)) % DAY_MIN;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/** "23:05" → 1385; undefined if it isn't a time. */
export function parseClock(s: string | null | undefined): number | undefined {
  const r = /^(\d{1,2}):(\d{2})$/.exec((s ?? '').trim());
  if (!r) return undefined;
  const h = Number(r[1]);
  const m = Number(r[2]);
  if (h > 23 || m > 59) return undefined;
  return h * 60 + m;
}

/** 432 → "7h 12m", 480 → "8h", 45 → "45m". Negative values are shown as their size. */
export function fmtDur(min: number): string {
  const t = Math.round(Math.abs(min));
  const h = Math.floor(t / 60);
  const m = t % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** Hours with at most one decimal, no trailing ".0": 7.5 → "7.5", 7 → "7". */
export const fmtHours = (h: number) => String(Math.round(h * 10) / 10);

export function median(xs: number[]): number | undefined {
  if (!xs.length) return undefined;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined);

/** Circular mean of clock times (23:50 and 00:10 average to 00:00, not 12:00). */
export function circMean(mins: number[]): number | undefined {
  if (!mins.length) return undefined;
  let s = 0;
  let c = 0;
  for (const m of mins) {
    const a = (wrap(m) / DAY_MIN) * 2 * Math.PI;
    s += Math.sin(a);
    c += Math.cos(a);
  }
  if (Math.abs(s) < 1e-9 && Math.abs(c) < 1e-9) return wrap(mins[0]!);
  return wrap((Math.atan2(s, c) / (2 * Math.PI)) * DAY_MIN);
}

/** Each time unwrapped to lie within ±12 h of the circular mean (so ordinary statistics work). */
export function unwrapAround(mins: number[], centre = circMean(mins)): number[] {
  if (centre === undefined) return [];
  return mins.map((m) => centre + clockDiff(m, centre));
}

/** Standard deviation of clock times in minutes, measured around the circular mean. */
export function circSd(mins: number[]): number | undefined {
  const c = circMean(mins);
  if (c === undefined) return undefined;
  const devs = mins.map((m) => clockDiff(m, c));
  return Math.sqrt(devs.reduce((a, d) => a + d * d, 0) / devs.length);
}

/** Median clock time (handles times either side of midnight). */
export function circMedian(mins: number[]): number | undefined {
  const m = median(unwrapAround(mins));
  return m === undefined ? undefined : wrap(m);
}
