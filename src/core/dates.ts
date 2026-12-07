/** Calendar dates are 'YYYY-MM-DD' strings in local time. */
export type ISODate = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
}

export function isISODate(s: unknown): s is ISODate {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toISO(fromISO(s)) === s;
}

export function addDays(s: ISODate, n: number): ISODate {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Whole days from a to b (b − a). DST-safe. */
export function daysBetween(a: ISODate, b: ISODate): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by!, bm! - 1, bd!) - Date.UTC(ay!, am! - 1, ad!)) / 86_400_000);
}

export function daysInMonth(y: number, m0: number): number {
  return new Date(y, m0 + 1, 0).getDate();
}

/** Adds months keeping the anchor day, clamped to month end (31 Jan + 1 → 28/29 Feb, then 31 Mar with anchor 31). */
export function addMonths(s: ISODate, n: number, anchorDay?: number): ISODate {
  const d = fromISO(s);
  const day = anchorDay ?? d.getDate();
  const total = d.getFullYear() * 12 + d.getMonth() + n;
  const y = Math.floor(total / 12);
  const m0 = total - y * 12;
  return `${y}-${pad(m0 + 1)}-${pad(Math.min(day, daysInMonth(y, m0)))}`;
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayMon(s: ISODate): number {
  return (fromISO(s).getDay() + 6) % 7;
}

export function weekStart(s: ISODate): ISODate {
  return addDays(s, -weekdayMon(s));
}

export function eachDay(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const monthShort = (s: ISODate) => MONTHS[Number(s.slice(5, 7)) - 1]!;
export const dowShort = (s: ISODate) => DOW[weekdayMon(s)]!;
export const DOW_SHORT = DOW;

/** "7 Dec" */
export function fmtDay(s: ISODate): string {
  return `${Number(s.slice(8, 10))} ${monthShort(s)}`;
}

/** "Today", "Yesterday", "Tomorrow", "Mon 7 Dec". */
export function fmtRelDay(s: ISODate, today: ISODate): string {
  const n = daysBetween(today, s);
  if (n === 0) return 'Today';
  if (n === -1) return 'Yesterday';
  if (n === 1) return 'Tomorrow';
  return `${dowShort(s)} ${fmtDay(s)}`;
}

/** A budget period: from payday to the day before the next payday. Keyed by its start date. */
export interface Period {
  key: ISODate;
  start: ISODate;
  /** Inclusive. */
  end: ISODate;
  days: number;
}

function startInMonth(y: number, m0: number, startDay: number): ISODate {
  return `${y}-${pad(m0 + 1)}-${pad(Math.min(startDay, daysInMonth(y, m0)))}`;
}

export function periodFor(date: ISODate, startDay = 1): Period {
  const d = fromISO(date);
  let y = d.getFullYear();
  let m0 = d.getMonth();
  let start = startInMonth(y, m0, startDay);
  if (date < start) {
    m0 -= 1;
    if (m0 < 0) {
      m0 = 11;
      y -= 1;
    }
    start = startInMonth(y, m0, startDay);
  }
  const ny = m0 === 11 ? y + 1 : y;
  const nm0 = (m0 + 1) % 12;
  const end = addDays(startInMonth(ny, nm0, startDay), -1);
  return { key: start, start, end, days: daysBetween(start, end) + 1 };
}

export function shiftPeriod(p: Period, n: number, startDay = 1): Period {
  // Middle of the period is safely inside it; shift by n months from there.
  const mid = addDays(p.start, 14);
  return periodFor(addMonths(mid, n, Number(mid.slice(8, 10))), startDay);
}

/** Label for a period: "December" for calendar months, "25 Nov – 24 Dec" otherwise. */
export function periodLabel(p: Period): string {
  if (p.start.slice(8) === '01') {
    const name = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(p.start.slice(5, 7)) - 1]!;
    return name;
  }
  return `${fmtDay(p.start)} – ${fmtDay(p.end)}`;
}

/** Last day of the month `s` is in. */
export function monthEnd(s: ISODate): ISODate {
  const [y, m] = s.split('-').map(Number) as [number, number];
  return `${s.slice(0, 8)}${String(daysInMonth(y, m - 1)).padStart(2, '0')}`;
}

const LONG_DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
/** "Monday 7 December". */
export const longDay = (s: ISODate) => LONG_DAY.format(new Date(`${s}T12:00:00`)).replace(',', '');
