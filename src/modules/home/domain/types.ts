import type { ISODate } from '../../../core/dates';
import type { Every } from '../../../core/recurrence';

export type Kind = 'chore' | 'admin';

/** Lucide icon keys an item can carry (mapped to components in ui/icons.tsx). */
export const ICON_KEYS = ['home', 'filter', 'fridge', 'plant', 'bed', 'car', 'alarm', 'shield', 'passport', 'id', 'receipt', 'wrench', 'clean', 'laundry', 'bulb'] as const;
export type IconKey = (typeof ICON_KEYS)[number];

export interface Item {
  id: string;
  name: string;
  kind: Kind;
  icon?: IconKey;
  /** undefined = one-off with a due date. */
  every?: Every;
  nextDate: ISODate;
  /** Month/year cadences keep this day of the month (a 31st stays on month end). */
  anchorDay?: number;
  /** Next due counts from when it was done (chores), not from the schedule (renewals). */
  fromDone?: boolean;
  /** Show as "due soon" this many days ahead. Default 0 for chores, 30 for admin. */
  remindDays?: number;
  notes?: string;
  active: boolean;
  createdAt: number;
}

export type Action = 'done' | 'skip';

export interface LogEntry {
  id: string;
  itemId: string;
  /** Day it was done or skipped. */
  date: ISODate;
  action: Action;
  /** The due date this entry resolved (for on-time and overdue history). */
  due: ISODate;
  createdAt: number;
}

export interface HomeSettings {
  id: 'main';
  onboarded: boolean;
}

/** What a new item needs (id, createdAt, active and anchorDay are filled in). */
export interface ItemDraft {
  name: string;
  kind: Kind;
  icon?: IconKey;
  every?: Every;
  nextDate: ISODate;
  fromDone?: boolean;
  remindDays?: number;
  notes?: string;
}
