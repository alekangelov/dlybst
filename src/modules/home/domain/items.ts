import { daysBetween, type ISODate } from '../../../core/dates';
import { everyLabel, firstAfter, stepAfter, type Every } from '../../../core/recurrence';
import type { Item, ItemDraft } from './types';

export type State = 'overdue' | 'today' | 'soon' | 'later';

export interface Status {
  state: State;
  /** nextDate − today: negative = days late. */
  days: number;
}

export interface Row {
  item: Item;
  status: Status;
}

export const DEFAULT_REMIND = { chore: 0, admin: 30 } as const;

/** Days ahead an item shows as "due soon". */
export const remindOf = (it: Pick<Item, 'kind' | 'remindDays'>) => Math.max(0, Math.round(it.remindDays ?? DEFAULT_REMIND[it.kind]));

export function statusOf(it: Item, today: ISODate): Status {
  const days = daysBetween(today, it.nextDate);
  const state: State = days < 0 ? 'overdue' : days === 0 ? 'today' : days <= remindOf(it) ? 'soon' : 'later';
  return { state, days };
}

export const isDue = (s: Status) => s.state === 'overdue' || s.state === 'today';

/** Active items with their status, most urgent first (earliest due, then name). */
export function agenda(items: Item[], today: ISODate): Row[] {
  return items
    .filter((it) => it.active)
    .map((item) => ({ item, status: statusOf(item, today) }))
    .sort((a, b) => (a.item.nextDate < b.item.nextDate ? -1 : a.item.nextDate > b.item.nextDate ? 1 : a.item.name.localeCompare(b.item.name)));
}

export function sections(rows: Row[]): Record<State, Row[]> {
  const out: Record<State, Row[]> = { overdue: [], today: [], soon: [], later: [] };
  for (const r of rows) out[r.status.state].push(r);
  return out;
}

export interface Counts {
  overdue: number;
  today: number;
  soon: number;
  /** overdue + due today */
  due: number;
}

export function counts(rows: Row[]): Counts {
  const s = sections(rows);
  return { overdue: s.overdue.length, today: s.today.length, soon: s.soon.length, due: s.overdue.length + s.today.length };
}

/** Month/year cadences keep the day of the month they started on; day/week ones don't need it. */
export function anchorFor(every: Every | undefined, date: ISODate): number | undefined {
  return every && (every.unit === 'month' || every.unit === 'year') ? Number(date.slice(8, 10)) : undefined;
}

export interface Next {
  nextDate: ISODate;
  active: boolean;
  anchorDay?: number;
}

/**
 * After "done" today. Repeating: fromDone counts one interval from today; otherwise the next scheduled
 * occurrence strictly after today (always at least one step, so doing it early moves it on). One-off: retires it.
 */
export function doneNext(it: Item, today: ISODate): Next {
  if (!it.every) return { nextDate: it.nextDate, active: false, ...(it.anchorDay !== undefined ? { anchorDay: it.anchorDay } : {}) };
  if (it.fromDone) {
    const anchorDay = anchorFor(it.every, today);
    return { nextDate: stepAfter(today, it.every, anchorDay), active: true, ...(anchorDay !== undefined ? { anchorDay } : {}) };
  }
  return scheduledNext(it, today);
}

/** After "skip" today: the next scheduled occurrence after today. One-offs can't be skipped. */
export function skipNext(it: Item, today: ISODate): Next | undefined {
  return it.every ? scheduledNext(it, today) : undefined;
}

export const canSkip = (it: Item) => !!it.every;

function scheduledNext(it: Item, today: ISODate): Next {
  const every = it.every!;
  const anchorDay = it.anchorDay ?? anchorFor(every, it.nextDate);
  const nextDate = firstAfter(stepAfter(it.nextDate, every, anchorDay), today, every, anchorDay);
  return { nextDate, active: true, ...(anchorDay !== undefined ? { anchorDay } : {}) };
}

/** A full item from a draft. */
export function newItem(d: ItemDraft, id: string, now: number): Item {
  const name = d.name.trim();
  const anchorDay = anchorFor(d.every, d.nextDate);
  return {
    id,
    name,
    kind: d.kind,
    nextDate: d.nextDate,
    active: true,
    createdAt: now,
    ...(d.icon ? { icon: d.icon } : {}),
    ...(d.every ? { every: { n: Math.max(1, Math.round(d.every.n)), unit: d.every.unit } } : {}),
    ...(anchorDay !== undefined ? { anchorDay } : {}),
    ...(d.every && d.fromDone ? { fromDone: true } : {}),
    ...(d.remindDays !== undefined ? { remindDays: Math.max(0, Math.round(d.remindDays)) } : {}),
    ...(d.notes?.trim() ? { notes: d.notes.trim() } : {}),
  };
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** "3 days late", "Due today", "Tomorrow", "In 12 days", "In 5 months". */
export function dueLabel(s: Status): string {
  if (s.days < 0) return `${plural(-s.days, 'day')} late`;
  if (s.days === 0) return 'Due today';
  if (s.days === 1) return 'Tomorrow';
  return `In ${spanLabel(s.days)}`;
}

/** "12 days", "5 weeks", "5 months", "2 years" (months rounded, years rounded down). */
export function spanLabel(days: number): string {
  if (days < 35) return plural(days, 'day');
  if (days < 75) return plural(Math.floor(days / 7), 'week');
  if (days < 730) return plural(Math.round(days / 30.44), 'month');
  return plural(Math.floor(days / 365.25), 'year');
}

/** "in 12 days", "tomorrow", "today". */
export function inLabel(days: number): string {
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `in ${spanLabel(days)}`;
}

export const cadenceLabel = (it: Pick<Item, 'every'>) => (it.every ? everyLabel(it.every) : 'One-off');

/** Needs attention: something more than a week late, or an admin item in its remind window and under two weeks away. */
export function needsWarn(rows: Row[]): boolean {
  return rows.some((r) => r.status.days < -7 || (r.item.kind === 'admin' && r.status.days <= remindOf(r.item) && r.status.days < 14));
}
