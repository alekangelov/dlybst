import { addDays, fromISO, type ISODate } from '../../../core/dates';
import type { Contact, ContactKind, Person } from '../domain/types';

/** Deterministic pseudo-random so the demo looks the same every time. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

interface Spec {
  id: string;
  name: string;
  cadence: number;
  /** Days ago of the latest contact. */
  lastAgo: number;
  kinds: ContactKind[];
  birthday?: (today: ISODate) => string;
  gifts?: string[];
  notes?: string;
}

const mmdd = (d: ISODate) => d.slice(5);

/**
 * Eight people with ~70 days of history ending `today`. Exactly one is overdue (Grandma),
 * Anna's birthday is in 4 days, Mom's was ~40 days ago and got a call. Ids are prefixed "demo-".
 */
export function demoData(today: ISODate, now: number): { people: Person[]; contacts: Contact[] } {
  const r = rng(7);
  const specs: Spec[] = [
    { id: 'mom', name: 'Mom', cadence: 7, lastAgo: 2, kinds: ['call', 'call', 'call', 'met'], birthday: (t) => `1962-${mmdd(addDays(t, -40))}`, gifts: ['Orchid', 'Spa voucher'], notes: 'Ask about the garden.' },
    { id: 'dad', name: 'Dad', cadence: 14, lastAgo: 6, kinds: ['call', 'met', 'text'], birthday: () => '1959-06-18', gifts: ['Whisky tasting'] },
    { id: 'anna', name: 'Anna', cadence: 14, lastAgo: 3, kinds: ['text', 'text', 'call', 'met'], birthday: (t) => `1994-${mmdd(addDays(t, 4))}`, gifts: ['Ceramics class', 'The new Sally Rooney'], notes: 'Sister. Moving flats in spring.' },
    { id: 'tom', name: 'Tom', cadence: 30, lastAgo: 12, kinds: ['met', 'text'], birthday: () => '03-21' },
    { id: 'lea', name: 'Lea', cadence: 30, lastAgo: 21, kinds: ['text', 'met', 'call'] },
    { id: 'marek', name: 'Marek', cadence: 30, lastAgo: 26, kinds: ['met', 'text'], notes: 'Climbing on Thursdays.' },
    { id: 'gran', name: 'Grandma', cadence: 14, lastAgo: 19, kinds: ['call'], birthday: () => '1938-09-02', notes: 'Prefers calls after lunch.' },
    { id: 'pete', name: 'Pete', cadence: 90, lastAgo: 40, kinds: ['text'], notes: 'Old colleague from the agency.' },
  ];
  const created = fromISO(addDays(today, -75)).getTime() + 9 * 3600e3;
  const people: Person[] = specs.map((s, i) => ({
    id: `demo-${s.id}`,
    name: s.name,
    cadenceDays: s.cadence,
    gifts: s.gifts ?? [],
    createdAt: Math.min(now, created + i * 60_000),
    ...(s.birthday ? { birthday: s.birthday(today) } : {}),
    ...(s.notes ? { notes: s.notes } : {}),
  }));

  const contacts: Contact[] = [];
  const start = addDays(today, -70);
  let n = 0;
  const NOTES = ['Long chat', 'Coffee', 'Quick catch-up', 'Dinner', 'Sent photos'];
  for (const s of specs) {
    const days = new Set<ISODate>();
    let d = addDays(today, -s.lastAgo);
    let k = 0;
    while (d >= start) {
      days.add(d);
      // Mostly on time, now and then a little late (gives the history some overdue days).
      const f = r() < 0.12 ? 1.1 + r() * 0.2 : 0.45 + r() * 0.5;
      d = addDays(d, -Math.max(1, Math.round(s.cadence * f)));
      if (++k > 60) break;
    }
    if (s.id === 'mom') days.add(addDays(today, -40)); // her birthday call
    for (const day of [...days].sort()) {
      const kind = s.kinds[Math.floor(r() * s.kinds.length)]!;
      const note = r() < 0.25 ? NOTES[Math.floor(r() * NOTES.length)] : undefined;
      contacts.push({
        id: `demo-c${n++}`,
        personId: `demo-${s.id}`,
        date: day,
        kind: s.id === 'mom' && day === addDays(today, -40) ? 'call' : kind,
        createdAt: Math.min(now, fromISO(day).getTime() + (10 + Math.floor(r() * 10)) * 3600e3),
        ...(note ? { note } : {}),
      });
    }
  }
  return { people, contacts };
}
