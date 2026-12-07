import { addDays, daysBetween, type ISODate, toISO } from '../../../core/dates';
import type { Contact, ContactKind, Person } from './types';

/** The day a person was added (local time). */
export const addedOn = (p: Person): ISODate => toISO(new Date(p.createdAt));

/** Latest contact date per person (ignores contacts after `upTo` when given). */
export function lastContacts(log: Contact[], upTo?: ISODate): Map<string, ISODate> {
  const out = new Map<string, ISODate>();
  for (const c of log) {
    if (upTo !== undefined && c.date > upTo) continue;
    const prev = out.get(c.personId);
    if (prev === undefined || c.date > prev) out.set(c.personId, c.date);
  }
  return out;
}

export interface Status {
  person: Person;
  /** Latest contact, if any. */
  last?: ISODate;
  /** Days since the last contact (or since the person was added). Never negative. */
  since: number;
  /** since − cadence: > 0 means overdue by that many days. */
  over: number;
  /** over / cadence: how late relative to how often. */
  ratio: number;
  /** Day the next contact is due. */
  dueOn: ISODate;
  overdue: boolean;
  /** More than twice the cadence without contact. */
  long: boolean;
}

/** Where a person stands on `today`. Contacts dated today count. */
export function statusOf(p: Person, last: ISODate | undefined, today: ISODate): Status {
  const base = last ?? addedOn(p);
  const cadence = Math.max(1, p.cadenceDays);
  const since = Math.max(0, daysBetween(base, today));
  const over = since - cadence;
  return {
    person: p,
    ...(last !== undefined ? { last } : {}),
    since,
    over,
    ratio: over / cadence,
    dueOn: addDays(base, cadence),
    overdue: over > 0,
    long: since > 2 * cadence,
  };
}

export const activePeople = (people: Person[]) => people.filter((p) => !p.archived);

export function statuses(people: Person[], log: Contact[], today: ISODate): Status[] {
  const last = lastContacts(log, today);
  return activePeople(people).map((p) => statusOf(p, last.get(p.id), today));
}

const byName = (a: Status, b: Status) => a.person.name.localeCompare(b.person.name);

/** Overdue people, most overdue first (days over, then over/cadence, then name). */
export function overdueQueue(all: Status[]): Status[] {
  return all.filter((s) => s.overdue).sort((a, b) => b.over - a.over || b.ratio - a.ratio || byName(a, b));
}

/** Everyone who isn't overdue, soonest due first. */
export function upNext(all: Status[]): Status[] {
  return all.filter((s) => !s.overdue).sort((a, b) => (a.dueOn < b.dueOn ? -1 : a.dueOn > b.dueOn ? 1 : 0) || byName(a, b));
}

/** Everyone, most overdue first, then soonest due (the Add form's order). */
export function byUrgency(all: Status[]): Status[] {
  return [...overdueQueue(all), ...upNext(all)];
}

/** "every week", "every 2 weeks", "every month", "every 3 months", "every 10 days". */
export function cadenceLabel(days: number): string {
  const d = Math.max(1, Math.round(days));
  if (d === 1) return 'every day';
  if (d === 7) return 'every week';
  if (d === 365) return 'every year';
  if (d % 30 === 0) return d === 30 ? 'every month' : `every ${d / 30} months`;
  if (d % 7 === 0) return `every ${d / 7} weeks`;
  return `every ${d} days`;
}

/** "23 days", "1 day", "today". */
export function daysLabel(n: number): string {
  if (n <= 0) return 'today';
  return n === 1 ? '1 day' : `${n} days`;
}

/** "in 3 days", "tomorrow", "today", "3 days ago". */
export function inDaysLabel(n: number): string {
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

/** The way you usually reach someone (most frequent kind; ties → most recent). Undefined with no history. */
export function usualKind(personId: string, log: Contact[]): ContactKind | undefined {
  const counts = new Map<ContactKind, { n: number; last: string }>();
  for (const c of log) {
    if (c.personId !== personId) continue;
    const cur = counts.get(c.kind) ?? { n: 0, last: '' };
    counts.set(c.kind, { n: cur.n + 1, last: c.date > cur.last ? c.date : cur.last });
  }
  let best: ContactKind | undefined;
  let bn = 0;
  let bl = '';
  for (const [k, v] of counts) {
    if (v.n > bn || (v.n === bn && v.last > bl)) {
      best = k;
      bn = v.n;
      bl = v.last;
    }
  }
  return best;
}

export const KIND_VERB: Record<ContactKind, string> = { call: 'Call', text: 'Text', met: 'See' };
export const KIND_LABEL: Record<ContactKind, string> = { call: 'Call', text: 'Text', met: 'Met' };
export const KIND_PAST: Record<ContactKind, string> = { call: 'Called', text: 'Texted', met: 'Met' };

/** One person's history, newest first. */
export function historyOf(personId: string, log: Contact[]): Contact[] {
  return log.filter((c) => c.personId === personId).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));
}

/** Case- and accent-insensitive name filter. */
export function matchName(name: string, q: string): boolean {
  const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  return norm(name).includes(norm(q.trim()));
}
