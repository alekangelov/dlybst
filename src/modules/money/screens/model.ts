import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import type { AppSettings } from '../db/schema';
import { type BudgetCtx, type CatBudget, categoryBudgets, fixedCategoryIds, limitFor } from '../domain/budget';
import { type ISODate, type Period, periodFor, toISO } from '../domain/dates';
import type { DayFacts } from '../domain/habits';
import { balanceAt, type CatIndex, DEBT_KINDS, HOLDING_KINDS, indexCats, inRange, kindOf, netWorthAt } from '../domain/ledger';
import type { Cents } from '../domain/money';
import { type Safe, isFlexSpend, safeToSpend } from '../domain/safe';
import type { Account, Budget, Category, Checkin, Goal, QuickPayee, Recurring, Rule, Snapshot, Transaction, Wish } from '../domain/types';
import { db } from '../store';

export interface Data {
  settings: AppSettings;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring: Recurring[];
  goals: Goal[];
  snapshots: Snapshot[];
  quickPayees: QuickPayee[];
  rules: Rule[];
  wishes: Wish[];
  checkins: Checkin[];
}

/** All data, live. Small enough (a few thousand rows) to recompute derived numbers on every change. */
export function useData(): Data | undefined {
  return useLiveQuery(async () => {
    const [settings, accounts, categories, transactions, budgets, recurring, goals, snapshots, quickPayees, rules, wishes, checkins] = await Promise.all([
      db.settings.get('main'),
      db.accounts.toArray(),
      db.categories.toArray(),
      db.transactions.orderBy('date').toArray(),
      db.budgets.toArray(),
      db.recurring.toArray(),
      db.goals.toArray(),
      db.snapshots.toArray(),
      db.quickPayees.toArray(),
      db.rules.toArray(),
      db.wishes.toArray(),
      db.checkins.toArray(),
    ]);
    if (!settings) return undefined;
    const byOrder = <T extends { order?: number; name: string }>(xs: T[]) => xs.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
    return { settings, accounts: byOrder(accounts), categories: byOrder(categories), transactions, budgets, recurring, goals, snapshots, quickPayees, rules, wishes, checkins };
  });
}

/** Today's date, refreshed when the app comes back to the foreground or the day rolls over. */
export function useToday(): ISODate {
  const [d, setD] = useState(() => toISO(new Date()));
  useEffect(() => {
    const tick = () => setD(toISO(new Date()));
    const iv = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return d;
}

export interface Model extends Data {
  today: ISODate;
  currency: string;
  startDay: number;
  period: Period;
  catIndex: CatIndex;
  accIndex: Map<string, Account>;
  fixed: Set<string>;
  ctx: BudgetCtx;
  rows: CatBudget[];
  safe: Safe;
  balances: Map<string, Cents>;
  liquid: Cents;
  netWorth: { assets: Cents; debts: Cents; net: Cents };
  facts: DayFacts;
  activeAccounts: Account[];
  /** Active accounts you spend from or get paid into (no real estate, land, vehicles…). */
  moneyAccounts: Account[];
  activeCats: Category[];
  rowsFor: (p: Period) => CatBudget[];
}

export function buildModel(d: Data, today: ISODate): Model {
  const s = d.settings;
  const startDay = s.monthStartDay;
  const period = periodFor(today, startDay);
  const catIndex = indexCats(d.categories);
  const accIndex = new Map(d.accounts.map((a) => [a.id, a]));
  const fixed = fixedCategoryIds(d.recurring);
  const budgetMap = new Map(d.budgets.map((b) => [b.id, b]));
  const ctx: BudgetCtx = { cats: d.categories, catIndex, budgets: budgetMap, txs: d.transactions, startDay, since: s.startedOn, fixed };
  const rows = categoryBudgets(period, today, ctx);

  const balances = new Map<string, Cents>();
  for (const a of d.accounts) balances.set(a.id, balanceAt(a, d.transactions, d.snapshots, today));
  let liquid = 0;
  for (const a of d.accounts) if (!a.archived && (a.kind === 'cash' || a.kind === 'checking' || a.kind === 'credit')) liquid += balances.get(a.id) ?? 0;
  const netWorth = netWorthAt(d.accounts.filter((a) => !a.archived), d.transactions, d.snapshots, today);

  const safe = safeToSpend({ today, period, rows, txs: d.transactions, catIndex, recs: d.recurring, liquid });

  // ---- daily facts for score, streaks and heatmap ----
  const spend = new Map<ISODate, Cents>();
  const logged = new Set<ISODate>();
  const saved = new Set<ISODate>();
  for (const t of d.transactions) {
    if (isFlexSpend(t, catIndex, fixed)) spend.set(t.date, (spend.get(t.date) ?? 0) - t.amount);
    if (!t.recurringId && !t.importHash) logged.add(t.date);
    if (kindOf(t, catIndex) === 'saving') saved.add(t.date);
  }
  const dailyCache = new Map<ISODate, Cents>();
  const budgetFor = (day: ISODate) => {
    const p = periodFor(day, startDay);
    let v = dailyCache.get(p.key);
    if (v === undefined) {
      let sum = 0;
      for (const c of d.categories) if (!c.archived && (c.group === 'needs' || c.group === 'wants') && !fixed.has(c.id)) sum += limitFor(c, p.key, budgetMap);
      v = Math.floor(sum / p.days);
      dailyCache.set(p.key, v);
    }
    return v;
  };
  const wants = d.categories.filter((c) => c.group === 'wants' && !c.archived);
  const wantsOverOn = (day: ISODate) => {
    const p = periodFor(day, startDay);
    const txs = inRange(d.transactions, p.start, day);
    let n = 0;
    for (const c of wants) {
      const limit = limitFor(c, p.key, budgetMap);
      if (!limit) continue;
      let sp = 0;
      for (const t of txs) if (t.categoryId === c.id && kindOf(t, catIndex) === 'spend') sp -= t.amount;
      if (sp > limit) n++;
    }
    return n;
  };
  const first = d.transactions[0]?.date;
  const since = first && first > s.startedOn ? first : s.startedOn;
  const facts: DayFacts = { spend, logged, noSpend: new Set(d.checkins.map((c) => c.date)), saved, budgetFor, wantsOverOn, since: since > today ? today : since };

  const periodRows = new Map<string, CatBudget[]>([[period.key, rows]]);
  const rowsFor = (p: Period) => {
    let r = periodRows.get(p.key);
    if (!r) {
      r = categoryBudgets(p, today, ctx);
      periodRows.set(p.key, r);
    }
    return r;
  };

  return {
    ...d,
    today,
    currency: s.currency,
    startDay,
    period,
    catIndex,
    accIndex,
    fixed,
    ctx,
    rows,
    safe,
    balances,
    liquid,
    netWorth,
    facts,
    activeAccounts: d.accounts.filter((a) => !a.archived),
    moneyAccounts: d.accounts.filter((a) => !a.archived && !HOLDING_KINDS.includes(a.kind)),
    activeCats: d.categories.filter((c) => !c.archived),
    rowsFor,
  };
}

export function useModel(): Model | undefined {
  const d = useData();
  const today = useToday();
  return useMemo(() => (d ? buildModel(d, today) : undefined), [d, today]);
}

/** Debt peak (positive) across debt accounts: opening, snapshots and today's balance. */
export function debtStats(m: Model): { peak: Cents; now: Cents } {
  let peak = 0;
  let now = 0;
  for (const a of m.accounts) {
    if (!DEBT_KINDS.includes(a.kind)) continue;
    const cur = Math.max(0, -(m.balances.get(a.id) ?? 0));
    let p = Math.max(cur, -a.openingBalance);
    for (const sn of m.snapshots) if (sn.accountId === a.id) p = Math.max(p, -sn.balance);
    peak += p;
    now += cur;
  }
  return { peak, now };
}

