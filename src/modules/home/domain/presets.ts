import { addMonths, type ISODate } from '../../../core/dates';
import { stepAfter, type Every } from '../../../core/recurrence';
import type { IconKey, ItemDraft, Kind } from './types';

export interface Preset {
  id: string;
  name: string;
  kind: Kind;
  icon: IconKey;
  every?: Every;
  fromDone?: boolean;
  remindDays?: number;
}

export const PRESETS: Preset[] = [
  { id: 'filter', name: 'Replace water filter', kind: 'chore', icon: 'filter', every: { n: 2, unit: 'month' }, fromDone: true },
  { id: 'fridge', name: 'Clean fridge', kind: 'chore', icon: 'fridge', every: { n: 1, unit: 'month' }, fromDone: true },
  { id: 'plants', name: 'Water plants', kind: 'chore', icon: 'plant', every: { n: 1, unit: 'week' }, fromDone: true },
  { id: 'sheets', name: 'Change bed sheets', kind: 'chore', icon: 'bed', every: { n: 2, unit: 'week' }, fromDone: true },
  { id: 'car', name: 'Car service', kind: 'chore', icon: 'car', every: { n: 1, unit: 'year' }, fromDone: true },
  { id: 'smoke', name: 'Smoke alarm test', kind: 'chore', icon: 'alarm', every: { n: 6, unit: 'month' } },
  { id: 'insurance', name: 'Insurance renewal', kind: 'admin', icon: 'shield', every: { n: 1, unit: 'year' }, remindDays: 30 },
  { id: 'passport', name: 'Passport expiry', kind: 'admin', icon: 'passport', remindDays: 180 },
  { id: 'idcard', name: 'ID card expiry', kind: 'admin', icon: 'id', remindDays: 90 },
  { id: 'warranty', name: 'Warranty end', kind: 'admin', icon: 'receipt', remindDays: 30 },
];

/** A sensible first due date: one interval from today for repeating items, a year out for one-off dates (to be edited). */
export const defaultDate = (p: Pick<Preset, 'every'>, today: ISODate): ISODate => (p.every ? stepAfter(today, p.every) : addMonths(today, 12));

export function presetDraft(p: Preset, today: ISODate, nextDate = defaultDate(p, today)): ItemDraft {
  return {
    name: p.name,
    kind: p.kind,
    icon: p.icon,
    nextDate,
    ...(p.every ? { every: { ...p.every } } : {}),
    ...(p.fromDone ? { fromDone: true } : {}),
    ...(p.remindDays !== undefined ? { remindDays: p.remindDays } : {}),
  };
}
