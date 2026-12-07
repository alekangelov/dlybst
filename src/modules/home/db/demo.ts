import { addDays, addMonths, fromISO, type ISODate } from '../../../core/dates';
import type { Every } from '../../../core/recurrence';
import { anchorFor } from '../domain/items';
import type { IconKey, Item, Kind, LogEntry } from '../domain/types';

/** Deterministic pseudo-random so the demo looks the same every time. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** One interval back (the reverse of core/recurrence's stepAfter). */
function stepBack(d: ISODate, e: Every): ISODate {
  switch (e.unit) {
    case 'day': return addDays(d, -e.n);
    case 'week': return addDays(d, -7 * e.n);
    case 'month': return addMonths(d, -e.n);
    case 'year': return addMonths(d, -12 * e.n);
  }
}

interface Spec {
  id: string;
  name: string;
  kind: Kind;
  icon: IconKey;
  every?: Every;
  fromDone?: boolean;
  remindDays?: number;
  /** Days from today to the next due date. */
  next: number;
}

const SPECS: Spec[] = [
  { id: 'plants', name: 'Water plants', kind: 'chore', icon: 'plant', every: { n: 1, unit: 'week' }, fromDone: true, next: -2 },
  { id: 'filter', name: 'Replace water filter', kind: 'chore', icon: 'filter', every: { n: 2, unit: 'month' }, fromDone: true, next: 0 },
  { id: 'sheets', name: 'Change bed sheets', kind: 'chore', icon: 'bed', every: { n: 2, unit: 'week' }, fromDone: true, next: 4 },
  { id: 'bins', name: 'Clean bins', kind: 'chore', icon: 'clean', every: { n: 3, unit: 'week' }, fromDone: true, next: 9 },
  { id: 'fridge', name: 'Clean fridge', kind: 'chore', icon: 'fridge', every: { n: 1, unit: 'month' }, fromDone: true, next: 12 },
  { id: 'insurance', name: 'Insurance renewal', kind: 'admin', icon: 'shield', every: { n: 1, unit: 'year' }, remindDays: 30, next: 24 },
  { id: 'smoke', name: 'Smoke alarm test', kind: 'chore', icon: 'alarm', every: { n: 6, unit: 'month' }, next: 41 },
  { id: 'car', name: 'Car service', kind: 'chore', icon: 'car', every: { n: 1, unit: 'year' }, fromDone: true, next: 112 },
  { id: 'passport', name: 'Passport expiry', kind: 'admin', icon: 'passport', remindDays: 180, next: 152 },
  { id: 'warranty', name: 'Laptop warranty end', kind: 'admin', icon: 'receipt', remindDays: 30, next: 236 },
];

/** ~70 days of done/skip history ending today, with one item overdue and one due today. Ids are prefixed "demo-". */
export function demoData(today: ISODate, now: number): { items: Item[]; log: LogEntry[] } {
  const r = rng(7);
  const start = addDays(today, -72);
  const created = Math.min(now, fromISO(start).getTime() + 9 * 3600e3);
  const items: Item[] = [];
  const log: LogEntry[] = [];
  let n = 0;
  for (const s of SPECS) {
    const nextDate = addDays(today, s.next);
    const anchorDay = anchorFor(s.every, nextDate);
    items.push({
      id: `demo-${s.id}`,
      name: s.name,
      kind: s.kind,
      icon: s.icon,
      nextDate,
      active: true,
      createdAt: created,
      ...(s.every ? { every: s.every } : {}),
      ...(anchorDay !== undefined ? { anchorDay } : {}),
      ...(s.fromDone ? { fromDone: true } : {}),
      ...(s.remindDays !== undefined ? { remindDays: s.remindDays } : {}),
    });
    if (!s.every) continue;
    // Walk back from the next due date: each earlier occurrence was done (mostly on time) or skipped.
    let next = nextDate;
    for (let guard = 0; guard < 40; guard++) {
      const roll = r();
      const delay = roll < 0.62 ? 0 : roll < 0.74 ? -1 : roll < 0.88 ? 1 : roll < 0.95 ? 2 : 4;
      const skip = r() < 0.07;
      const prev = stepBack(next, s.every);
      // fromDone: the next due is one interval after the day it was done; otherwise the schedule fixes the due date.
      const date = s.fromDone ? prev : addDays(prev, skip ? 0 : delay);
      const due = s.fromDone ? addDays(prev, skip ? 0 : -delay) : prev;
      if (date < start) break;
      if (date < today) {
        const at = fromISO(date).getTime() + (9 + Math.floor(r() * 12)) * 3600e3;
        log.push({ id: `demo-${n++}`, itemId: `demo-${s.id}`, date, due, action: skip ? 'skip' : 'done', createdAt: Math.min(now, at) });
      }
      next = due;
    }
  }
  log.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { items, log };
}
