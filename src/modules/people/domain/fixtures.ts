import { fromISO, type ISODate } from '../../../core/dates';
import type { Contact, ContactKind, Person } from './types';

/** Local noon on a date, as ms (createdAt). */
export const at = (d: ISODate, h = 12) => fromISO(d).getTime() + h * 3600e3;

export const person = (id: string, cadenceDays: number, added: ISODate, extra: Partial<Person> = {}): Person => ({
  id, name: id[0]!.toUpperCase() + id.slice(1), cadenceDays, gifts: [], createdAt: at(added), ...extra,
});

let n = 0;
export const contact = (personId: string, date: ISODate, kind: ContactKind = 'call'): Contact => ({ id: `c${n++}`, personId, date, kind, createdAt: at(date) });
