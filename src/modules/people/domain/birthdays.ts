import { daysBetween, type ISODate } from '../../../core/dates';
import type { Person } from './types';

export interface ParsedBirthday {
  month: number;
  day: number;
  year?: number;
}

/** 'MM-DD' or 'YYYY-MM-DD' → parts; undefined when malformed or impossible (e.g. 04-31). */
export function parseBirthday(s: string | undefined): ParsedBirthday | undefined {
  if (!s) return undefined;
  const m = /^(?:(\d{4})-)?(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return undefined;
  const year = m[1] !== undefined ? Number(m[1]) : undefined;
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1) return undefined;
  // Feb 29 is always allowed without a year; with a year it must exist.
  const max = month === 2 ? (year === undefined || isLeap(year) ? 29 : 28) : [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]!;
  if (day > max) return undefined;
  return { month, day, ...(year !== undefined ? { year } : {}) };
}

export const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

const pad = (n: number) => String(n).padStart(2, '0');

/** The birthday's date in year `y` (Feb 29 → Feb 28 in non-leap years). */
export function birthdayIn(b: ParsedBirthday, y: number): ISODate {
  const day = b.month === 2 && b.day === 29 && !isLeap(y) ? 28 : b.day;
  return `${y}-${pad(b.month)}-${pad(day)}`;
}

export interface NextBirthday {
  date: ISODate;
  /** 0 = today. */
  inDays: number;
  /** Age they turn, when the year is known. */
  turns?: number;
}

/** The next birthday on or after `today`. */
export function nextBirthday(s: string | undefined, today: ISODate): NextBirthday | undefined {
  const b = parseBirthday(s);
  if (!b) return undefined;
  const y = Number(today.slice(0, 4));
  let date = birthdayIn(b, y);
  if (date < today) date = birthdayIn(b, y + 1);
  const turns = b.year !== undefined ? Number(date.slice(0, 4)) - b.year : undefined;
  return { date, inDays: daysBetween(today, date), ...(turns !== undefined && turns > 0 ? { turns } : {}) };
}

export interface Upcoming extends NextBirthday {
  person: Person;
}

/** Active people whose birthday is within `leadDays` (today included), soonest first. */
export function upcomingBirthdays(people: Person[], today: ISODate, leadDays: number): Upcoming[] {
  const out: Upcoming[] = [];
  for (const p of people) {
    if (p.archived) continue;
    const n = nextBirthday(p.birthday, today);
    if (n && n.inDays <= leadDays) out.push({ ...n, person: p });
  }
  return out.sort((a, b) => a.inDays - b.inDays || a.person.name.localeCompare(b.person.name));
}

/** Is `date` within `window` days of this birthday (checks the surrounding years too)? */
export function nearBirthday(s: string | undefined, date: ISODate, window = 1): boolean {
  const b = parseBirthday(s);
  if (!b) return false;
  const y = Number(date.slice(0, 4));
  return [y - 1, y, y + 1].some((yy) => Math.abs(daysBetween(birthdayIn(b, yy), date)) <= window);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "4 Mar", "4 Mar 1961". */
export function birthdayLabel(s: string | undefined): string {
  const b = parseBirthday(s);
  if (!b) return '';
  return `${b.day} ${MONTHS[b.month - 1]}${b.year !== undefined ? ` ${b.year}` : ''}`;
}

/** Normalises user input ("1990-03-04", "03-04", "3/4", "4.3.1990") to the stored form, or undefined. */
export function normaliseBirthday(input: string): string | undefined {
  const t = input.trim();
  if (!t) return undefined;
  if (parseBirthday(t)) return t;
  // Day-first with dots or slashes: 4.3., 4.3.1990, 4/3/1990
  const m = /^(\d{1,2})[./](\d{1,2})[./]?(\d{4})?$/.exec(t);
  if (!m) return undefined;
  const s = `${m[3] ? `${m[3]}-` : ''}${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
  return parseBirthday(s) ? s : undefined;
}

/** Stored form → what the user types: "1990-03-04" → "4.3.1990", "03-04" → "4.3.". */
export function birthdayInput(s: string | undefined): string {
  const b = parseBirthday(s);
  if (!b) return '';
  return `${b.day}.${b.month}.${b.year ?? ''}`;
}
