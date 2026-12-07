import { addDays, daysBetween, eachDay, type ISODate, monthEnd, weekStart } from '../../../core/dates';
import { nearBirthday } from './birthdays';
import { activePeople, addedOn } from './people';
import type { Contact, Person } from './types';

/** Contacts per person, dates ascending. */
function datesByPerson(log: Contact[]): Map<string, ISODate[]> {
  const m = new Map<string, ISODate[]>();
  for (const c of log) {
    const xs = m.get(c.personId) ?? [];
    xs.push(c.date);
    m.set(c.personId, xs);
  }
  for (const xs of m.values()) xs.sort();
  return m;
}

/**
 * For each day in [from, to]: was anyone overdue at the end of that day?
 * Only active people who had been added by that day count. Days before anyone was added are left out.
 */
export function overdueDays(people: Person[], log: Contact[], from: ISODate, to: ISODate): Map<ISODate, boolean> {
  const out = new Map<ISODate, boolean>();
  const act = activePeople(people);
  if (!act.length || from > to) return out;
  const first = act.map(addedOn).sort()[0]!;
  const start = from < first ? first : from;
  if (start > to) return out;
  const dates = datesByPerson(log);
  const tracks = act.map((p) => ({ p, added: addedOn(p), ds: dates.get(p.id) ?? [], i: 0, last: undefined as ISODate | undefined }));
  for (const d of eachDay(start, to)) {
    let any = false;
    for (const t of tracks) {
      if (t.added > d) continue;
      while (t.i < t.ds.length && t.ds[t.i]! <= d) t.last = t.ds[t.i++];
      const base = t.last ?? t.added;
      if (daysBetween(base, d) > Math.max(1, t.p.cadenceDays)) any = true;
    }
    out.set(d, any);
  }
  return out;
}

export interface Streak {
  /** Days in a row ending today with nobody overdue (0 if someone is overdue today). */
  current: number;
  best: number;
}

/** "Nobody overdue" streaks, from the full history. */
export function clearStreak(people: Person[], log: Contact[], today: ISODate): Streak {
  const days = overdueDays(people, log, '0000-01-01', today);
  let run = 0;
  let best = 0;
  for (const over of days.values()) {
    run = over ? 0 : run + 1;
    if (run > best) best = run;
  }
  return { current: days.size ? run : 0, best };
}

export interface WeekCount {
  start: ISODate;
  count: number;
}

/** Contacts in each of the last `weeks` weeks (Monday-start), oldest first, ending with the current week. */
export function contactsPerWeek(log: Contact[], today: ISODate, weeks: number): WeekCount[] {
  const first = addDays(weekStart(today), -(weeks - 1) * 7);
  const out: WeekCount[] = Array.from({ length: weeks }, (_, i) => ({ start: addDays(first, i * 7), count: 0 }));
  for (const c of log) {
    if (c.date < first || c.date > today) continue;
    const i = Math.floor(daysBetween(first, c.date) / 7);
    out[i]!.count++;
  }
  return out;
}

export const contactsBetween = (log: Contact[], from: ISODate, to: ISODate) => log.filter((c) => c.date >= from && c.date <= to).length;

export interface PersonCount {
  person: Person;
  count: number;
}

/** Contacts per active person in [from, to], most first (ties by name). */
export function countsByPerson(people: Person[], log: Contact[], from: ISODate, to: ISODate): PersonCount[] {
  const n = new Map<string, number>();
  for (const c of log) if (c.date >= from && c.date <= to) n.set(c.personId, (n.get(c.personId) ?? 0) + 1);
  return activePeople(people)
    .map((person) => ({ person, count: n.get(person.id) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.person.name.localeCompare(b.person.name));
}

/** Expected contacts per week if everyone is reached once per cadence. */
export const expectedPerWeek = (people: Person[]) => activePeople(people).reduce((s, p) => s + 7 / Math.max(1, p.cadenceDays), 0);

export interface WeekScore {
  score: number;
  label: string;
  /** Share of people within cadence today (0..1). */
  within: number;
  contacts: number;
}

/**
 * This week: 70% share of people within cadence (as of today, the week's latest day),
 * 30% contacts this week vs what everyone's cadence asks for. Undefined with nobody to keep up with.
 */
export function weekScore(people: Person[], log: Contact[], today: ISODate): WeekScore | undefined {
  const act = activePeople(people).filter((p) => addedOn(p) <= today);
  if (!act.length) return undefined;
  const last = new Map<string, ISODate>();
  for (const c of log) if (c.date <= today && (last.get(c.personId) ?? '') < c.date) last.set(c.personId, c.date);
  const ok = act.filter((p) => daysBetween(last.get(p.id) ?? addedOn(p), today) <= Math.max(1, p.cadenceDays)).length;
  const within = ok / act.length;
  const contacts = contactsBetween(log, weekStart(today), today);
  const target = Math.max(1, expectedPerWeek(act));
  const score = Math.round(70 * within + 30 * Math.min(1, contacts / target));
  const label = score >= 85 ? 'Close week' : score >= 65 ? 'Good week' : score >= 40 ? 'Drifting' : 'Quiet week';
  return { score, label, within, contacts };
}

/** Was every active person (added before the month ended) contacted in the month of `day`? Returns share contacted. */
export function monthCoverage(people: Person[], log: Contact[], day: ISODate): { contacted: number; total: number } {
  const from = `${day.slice(0, 8)}01`;
  const to = monthEnd(day);
  const act = activePeople(people).filter((p) => addedOn(p) <= to);
  const hit = new Set(log.filter((c) => c.date >= from && c.date <= to).map((c) => c.personId));
  return { contacted: act.filter((p) => hit.has(p.id)).length, total: act.length };
}

export interface PeopleMilestone {
  id: string;
  title: string;
  detail: string;
  unlocked: boolean;
  progress: number;
}

export function milestones(people: Person[], log: Contact[], today: ISODate, streak: Streak = clearStreak(people, log, today)): PeopleMilestone[] {
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const months = new Set(log.filter((c) => c.date <= today).map((c) => c.date.slice(0, 7)));
  const fullMonth = [...months].some((m) => {
    const c = monthCoverage(people, log, `${m}-01`);
    return c.total > 0 && c.contacted === c.total;
  });
  const now = monthCoverage(people, log, today);
  const byId = new Map(people.map((p) => [p.id, p]));
  const remembered = log.some((c) => nearBirthday(byId.get(c.personId)?.birthday, c.date, 1));
  return [
    { id: 'clear7', title: 'A week in touch', detail: '7 days in a row with nobody overdue', unlocked: streak.best >= 7, progress: clamp(streak.best / 7) },
    { id: 'clear30', title: 'A month in touch', detail: '30 days in a row with nobody overdue', unlocked: streak.best >= 30, progress: clamp(streak.best / 30) },
    { id: 'contacts50', title: 'Fifty hellos', detail: 'Log 50 contacts', unlocked: log.length >= 50, progress: clamp(log.length / 50) },
    {
      id: 'fullMonth',
      title: 'Everyone this month',
      detail: 'Reach every person in one calendar month',
      unlocked: fullMonth,
      progress: fullMonth ? 1 : now.total ? clamp(now.contacted / now.total) : 0,
    },
    { id: 'birthday', title: 'Remembered', detail: 'Get in touch on someone’s birthday', unlocked: remembered, progress: remembered ? 1 : 0 },
  ];
}
