import type { ISODate } from './dates';
import type { Cents } from './money';

export type AccountKind = 'cash' | 'checking' | 'savings' | 'credit' | 'investment' | 'loan' | 'property' | 'land' | 'vehicle' | 'asset';
export type CategoryGroup = 'needs' | 'wants' | 'savings' | 'income';
export type Cadence = 'weekly' | 'monthly' | 'yearly';

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  /** Balance on `openedOn` (or the start of time). Loans/credit owed are negative. */
  openingBalance: Cents;
  openedOn?: ISODate;
  archived: boolean;
  order?: number;
  /** ISO 4217 code. Undefined = the main currency. Each currency is its own pot (no conversion). */
  currency?: string;
}

export interface Category {
  id: string;
  name: string;
  /** lucide icon name, see ui/icons.ts */
  icon: string;
  group: CategoryGroup;
  /** Default monthly limit; per-period overrides live in Budget. */
  limit?: Cents;
  /** Default monthly limits in other currency pots, by currency code (the main pot uses `limit`). */
  limitsBy?: Record<string, Cents>;
  /** Unused budget (or overspend) carries into the next period. */
  rollover?: boolean;
  archived: boolean;
  order?: number;
}

export interface Transaction {
  id: string;
  date: ISODate;
  /** −expense, +income. For transfers: −out on the source, +in on the destination. */
  amount: Cents;
  accountId: string;
  categoryId?: string;
  payee?: string;
  note?: string;
  /** Both legs of a transfer share this id. */
  transferId?: string;
  recurringId?: string;
  /** Set by CSV import: the dedupe hash. */
  importHash?: string;
  createdAt: number;
}

export interface Budget {
  /** `${period}:${categoryId}` */
  id: string;
  period: ISODate;
  categoryId: string;
  limit: Cents;
  /** Currency pot of this override. Undefined = main. Non-main ids are `${currency}|${period}:${categoryId}`. */
  currency?: string;
}

export interface Recurring {
  id: string;
  name: string;
  /** −bill, +income */
  amount: Cents;
  accountId: string;
  categoryId?: string;
  cadence: Cadence;
  /** Next occurrence not yet posted. */
  nextDate: ISODate;
  /** Day of month the series is anchored to (keeps 31st bills on month end). */
  anchorDay?: number;
  autoPost: boolean;
  active: boolean;
}

export interface Goal {
  id: string;
  name: string;
  target: Cents;
  /** Progress = this account's balance. Otherwise `saved` is tracked by hand. */
  accountId?: string;
  saved?: Cents;
  by?: ISODate;
  createdAt: number;
  doneAt?: number;
}

/** A manual balance check, e.g. an investment account's value on a date. */
export interface Snapshot {
  /** `${accountId}:${date}` */
  id: string;
  accountId: string;
  date: ISODate;
  balance: Cents;
}

export interface QuickPayee {
  id: string;
  payee: string;
  amount: Cents; // negative = expense
  categoryId?: string;
  accountId?: string;
}

export interface Rule {
  id: string;
  /** Lowercased substring matched against the normalised payee. */
  contains: string;
  categoryId: string;
}

export type WishStatus = 'waiting' | 'bought' | 'skipped';
export interface Wish {
  id: string;
  name: string;
  amount: Cents; // positive
  categoryId?: string;
  createdAt: number;
  /** Ready to decide after this (ms). */
  until: number;
  status: WishStatus;
  decidedAt?: number;
}

export interface Checkin {
  /** One per day */
  date: ISODate;
  noSpend: true;
}
