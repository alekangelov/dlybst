import type { Account, Category, Recurring, Transaction } from './types';

let n = 0;
export const tx = (date: string, amount: number, categoryId?: string, extra: Partial<Transaction> = {}): Transaction => ({
  id: `t${n++}`, date, amount, accountId: 'chk', createdAt: n, ...(categoryId ? { categoryId } : {}), ...extra,
});
export const cat = (id: string, group: Category['group'], limit?: number, extra: Partial<Category> = {}): Category => ({
  id, name: id, icon: 'circle', group, archived: false, ...(limit !== undefined ? { limit } : {}), ...extra,
});
export const acc = (id: string, kind: Account['kind'], openingBalance = 0, extra: Partial<Account> = {}): Account => ({
  id, name: id, kind, openingBalance, archived: false, ...extra,
});
export const rec = (id: string, amount: number, nextDate: string, extra: Partial<Recurring> = {}): Recurring => ({
  id, name: id, amount, accountId: 'chk', cadence: 'monthly', nextDate, autoPost: false, active: true, ...extra,
});
