import type { ISODate } from '../../../core/dates';

export type ContactKind = 'call' | 'text' | 'met';
export const KINDS: ContactKind[] = ['call', 'text', 'met'];

export interface Person {
  id: string;
  name: string;
  /** Reach out at least every n days. */
  cadenceDays: number;
  /** 'MM-DD' or 'YYYY-MM-DD' (year known → age). */
  birthday?: string;
  notes?: string;
  /** Gift ideas. */
  gifts: string[];
  archived?: boolean;
  /** ms epoch. A person never contacted counts from this day. */
  createdAt: number;
}

export interface Contact {
  id: string;
  personId: string;
  date: ISODate;
  kind: ContactKind;
  note?: string;
  createdAt: number;
}
