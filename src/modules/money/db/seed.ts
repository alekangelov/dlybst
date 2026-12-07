import type { ISODate } from '../domain/dates';
import type { Category, CategoryGroup } from '../domain/types';
import type { AppSettings } from './schema';

type Seed = [id: string, name: string, icon: string, group: CategoryGroup, share?: number];

/** Default categories. `share` = suggested slice of the group budget (50/30/20 of income). */
export const SEED_CATEGORIES: Seed[] = [
  ['rent', 'Rent', 'house', 'needs', 0.5],
  ['groceries', 'Groceries', 'shopping-cart', 'needs', 0.22],
  ['utilities', 'Utilities', 'zap', 'needs', 0.1],
  ['transport', 'Transport', 'bus', 'needs', 0.08],
  ['phone', 'Phone & internet', 'smartphone', 'needs', 0.04],
  ['health', 'Health', 'heart-pulse', 'needs', 0.03],
  ['insurance', 'Insurance', 'shield', 'needs', 0.03],
  ['eating-out', 'Eating out', 'utensils', 'wants', 0.25],
  ['coffee', 'Coffee', 'coffee', 'wants', 0.06],
  ['shopping', 'Shopping', 'shopping-bag', 'wants', 0.2],
  ['fun', 'Fun', 'ticket', 'wants', 0.14],
  ['subscriptions', 'Subscriptions', 'repeat', 'wants', 0.08],
  ['travel', 'Travel', 'plane', 'wants', 0.17],
  ['gifts', 'Gifts', 'gift', 'wants', 0.05],
  ['care', 'Personal care', 'sparkles', 'wants', 0.05],
  ['savings', 'Savings', 'piggy-bank', 'savings', 0.6],
  ['investing', 'Investing', 'trending-up', 'savings', 0.4],
  ['debt', 'Debt payoff', 'landmark', 'savings', 0],
  ['salary', 'Salary', 'briefcase', 'income'],
  ['other-income', 'Other income', 'banknote', 'income'],
];

export const seedCategories = (): Category[] =>
  SEED_CATEGORIES.map(([id, name, icon, group], order) => ({ id, name, icon, group, archived: false, order, ...(group === 'savings' || group === 'wants' ? { rollover: group === 'savings' } : {}) }));

export const seedShare = (id: string) => SEED_CATEGORIES.find((c) => c[0] === id)?.[4] ?? 0;

export const seedSettings = (today: ISODate): AppSettings => ({
  id: 'main',
  currency: 'EUR',
  monthStartDay: 1,
  hoursPerMonth: 160,
  onboarded: false,
  startedOn: today,
  dismissed: [],
  csvMappings: {},
  coolOffHours: 48,
});
