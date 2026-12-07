import { eachDay, type ISODate } from '../../../core/dates';
import { upcomingBirthdays, type Upcoming } from './birthdays';
import { clearStreak, contactsPerWeek, milestones, type PeopleMilestone, type Streak, type WeekCount, weekScore, type WeekScore } from './history';
import { activePeople, byUrgency, cadenceLabel, daysLabel, inDaysLabel, KIND_VERB, overdueQueue, statuses, type Status, upNext, usualKind } from './people';
import type { Contact, Person } from './types';

export interface PeopleSettingsLike {
  onboarded: boolean;
  birthdayLeadDays: number;
}

export interface Headline {
  kind: 'empty' | 'birthdayToday' | 'overdue' | 'birthday' | 'calm';
  hero: string;
  sub: string;
  personId?: string;
}

export interface PeopleModel {
  today: ISODate;
  settings: PeopleSettingsLike;
  /** Everyone incl. archived, by name. */
  people: Person[];
  active: Person[];
  /** Every contact, newest first. */
  log: Contact[];
  /** Status per active person id. */
  status: Map<string, Status>;
  /** Overdue, most overdue first. */
  queue: Status[];
  /** Not overdue, soonest due first. */
  rest: Status[];
  /** Overdue first, then by next due (Add form order). */
  ordered: Status[];
  birthdays: Upcoming[];
  streak: Streak;
  weeks: WeekCount[];
  thisWeek: number;
  week?: WeekScore;
  milestones: PeopleMilestone[];
  headline: Headline;
  nobodyOverdue: boolean;
  /** Someone is more than 2× their cadence without contact. */
  warn: boolean;
}

const possessive = (name: string) => (name.endsWith('s') ? `${name}’` : `${name}’s`);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The Today card's one hero and quiet line. Birthday today beats everything, then overdue, then upcoming birthdays. */
export function headline(queue: Status[], rest: Status[], birthdays: Upcoming[], log: Contact[]): Headline {
  if (!queue.length && !rest.length) return { kind: 'empty', hero: 'Add people', sub: 'Keep in touch with the ones who matter' };
  const gifts = (p: Person) => (p.gifts.length ? plural(p.gifts.length, 'gift idea') : '');
  const today = birthdays.find((b) => b.inDays === 0);
  if (today) {
    const sub = [today.turns !== undefined ? `turns ${today.turns} today` : 'today', gifts(today.person)].filter(Boolean).join(' · ');
    return { kind: 'birthdayToday', hero: `${possessive(today.person.name)} birthday`, sub, personId: today.person.id };
  }
  const top = queue[0];
  if (top) {
    const verb = KIND_VERB[usualKind(top.person.id, log) ?? 'call'];
    return { kind: 'overdue', hero: `${verb} ${top.person.name}`, sub: `${daysLabel(top.since)} · ${cadenceLabel(top.person.cadenceDays)}`, personId: top.person.id };
  }
  const soon = birthdays[0];
  if (soon) {
    const sub = [inDaysLabel(soon.inDays), gifts(soon.person)].filter(Boolean).join(' · ');
    return { kind: 'birthday', hero: `${possessive(soon.person.name)} birthday`, sub, personId: soon.person.id };
  }
  const next = rest[0]!;
  return { kind: 'calm', hero: 'All caught up', sub: `Next: ${next.person.name}, ${dueLabel(next)}` };
}

/** "due today", "due tomorrow", "due in 5 days", or "5 days over" for an overdue person. */
export function dueLabel(s: Status): string {
  if (s.overdue) return `${daysLabel(s.over)} over`;
  return `due ${inDaysLabel(Math.max(0, s.person.cadenceDays - s.since))}`;
}

export function derive(settings: PeopleSettingsLike, people: Person[], log: Contact[], today: ISODate): PeopleModel {
  const sortedPeople = [...people].sort((a, b) => a.name.localeCompare(b.name));
  const sortedLog = [...log].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));
  const all = statuses(people, log, today);
  const queue = overdueQueue(all);
  const rest = upNext(all);
  const birthdays = upcomingBirthdays(people, today, settings.birthdayLeadDays);
  const streak = clearStreak(people, log, today);
  const weeks = contactsPerWeek(log, today, 12);
  const week = weekScore(people, log, today);
  return {
    today,
    settings,
    people: sortedPeople,
    active: activePeople(sortedPeople),
    log: sortedLog,
    status: new Map(all.map((s) => [s.person.id, s])),
    queue,
    rest,
    ordered: byUrgency(all),
    birthdays,
    streak,
    weeks,
    thisWeek: weeks.at(-1)?.count ?? 0,
    ...(week ? { week } : {}),
    milestones: milestones(people, log, today, streak),
    headline: headline(queue, rest, birthdays, log),
    nobodyOverdue: queue.length === 0,
    warn: queue.some((s) => s.long),
  };
}

/** Bigger = needs you now. */
export function urgency(m: PeopleModel): number {
  if (!m.settings.onboarded) return 5;
  if (m.birthdays.some((b) => b.inDays === 0)) return 70;
  if (m.warn) return 60;
  if (m.queue.length) return 40;
  if (m.birthdays.length) return 25;
  return 0;
}

/** Insights metrics per day in [from, to], only from the first logged contact on. */
export function dailyMetrics(log: Contact[], from: ISODate, to: ISODate): Map<ISODate, Record<string, number>> {
  const out = new Map<ISODate, Record<string, number>>();
  if (!log.length) return out;
  const first = log.reduce((a, c) => (c.date < a ? c.date : a), log[0]!.date);
  const start = from < first ? first : from;
  if (start > to) return out;
  const n = new Map<ISODate, number>();
  for (const c of log) n.set(c.date, (n.get(c.date) ?? 0) + 1);
  for (const d of eachDay(start, to)) {
    const k = n.get(d) ?? 0;
    out.set(d, { social: k > 0 ? 1 : 0, contacts: k });
  }
  return out;
}

