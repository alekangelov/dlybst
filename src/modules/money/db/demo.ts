import { addDays, addMonths, fromISO, type ISODate, periodFor, weekdayMon } from '../domain/dates';
import type { Cents } from '../domain/money';
import type { Account, Checkin, Goal, QuickPayee, Recurring, Snapshot, Transaction, Wish } from '../domain/types';

/** Deterministic pseudo-random so the demo looks the same every time. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** About four months of realistic history ending today. Ids are prefixed "demo-". */
export function demoData(today: ISODate, now: number) {
  const r = rng(42);
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)]!;
  const amt = (lo: number, hi: number) => -Math.round((lo + r() * (hi - lo)) * 100);
  const start = addDays(periodFor(addMonths(today, -4), 1).start, 0);
  let n = 0;
  const txs: Transaction[] = [];
  const t = (date: ISODate, amount: Cents, categoryId: string | undefined, payee: string, extra: Partial<Transaction> = {}) => {
    if (date > today) return;
    txs.push({ id: `demo-${n++}`, date, amount, accountId: 'demo-chk', createdAt: Math.min(now, fromISO(date).getTime() + 12 * 3600e3 + n * 1000), payee, ...(categoryId ? { categoryId } : {}), ...extra });
  };

  const accounts: Account[] = [
    { id: 'demo-chk', name: 'Current', kind: 'checking', openingBalance: 184000, openedOn: addDays(start, -1), archived: false, order: 0 },
    { id: 'demo-sav', name: 'Savings', kind: 'savings', openingBalance: 420000, openedOn: addDays(start, -1), archived: false, order: 1 },
    { id: 'demo-card', name: 'Credit card', kind: 'credit', openingBalance: -12000, openedOn: addDays(start, -1), archived: false, order: 2 },
    { id: 'demo-inv', name: 'ETF portfolio', kind: 'investment', openingBalance: 650000, openedOn: addDays(start, -1), archived: false, order: 3 },
    { id: 'demo-loan', name: 'Car loan', kind: 'loan', openingBalance: -560000, openedOn: addDays(start, -1), archived: false, order: 4 },
    { id: 'demo-flat', name: 'Apartment', kind: 'property', openingBalance: 21500000, openedOn: addDays(start, -1), archived: false, order: 5 },
    { id: 'demo-mort', name: 'Mortgage', kind: 'loan', openingBalance: -14800000, openedOn: addDays(start, -1), archived: false, order: 6 },
    { id: 'demo-car', name: 'Car', kind: 'vehicle', openingBalance: 1100000, openedOn: addDays(start, -1), archived: false, order: 7 },
  ];

  for (let d = start; d <= today; d = addDays(d, 1)) {
    const dom = Number(d.slice(8, 10));
    const wd = weekdayMon(d);
    if (dom === 1) {
      t(d, 285000, 'salary', 'Acme s.r.o.');
      t(d, -85000, 'rent', 'Rent', { recurringId: 'demo-rent' });
      t(d, -40000, 'savings', 'To savings', { transferId: `demo-x${n}` });
      txs.push({ id: `demo-${n++}`, date: d, amount: 40000, accountId: 'demo-sav', transferId: txs.at(-1)!.transferId!, createdAt: now });
      t(d, -25000, 'investing', 'To ETF', { transferId: `demo-y${n}` });
      txs.push({ id: `demo-${n++}`, date: d, amount: 25000, accountId: 'demo-inv', transferId: txs.at(-1)!.transferId!, createdAt: now });
    }
    if (dom === 5) {
      t(d, -21000, 'debt', 'Car loan', { transferId: `demo-l${n}` });
      txs.push({ id: `demo-${n++}`, date: d, amount: 21000, accountId: 'demo-loan', transferId: txs.at(-1)!.transferId!, createdAt: now });
    }
    if (dom === 8) t(d, amt(68, 92), 'utilities', 'ZSE Energia');
    if (dom === 12) t(d, -1999, 'phone', 'Orange');
    if (dom === 14) t(d, -1099, 'subscriptions', 'SPOTIFY');
    if (dom === 21) t(d, -1299, 'subscriptions', 'Netflix', { recurringId: 'demo-netflix' });
    if (dom === 3) t(d, -3900, 'fun', 'Gym membership');
    // daily life
    if (wd === 1 || wd === 4 || (wd === 5 && r() < 0.5)) t(d, amt(18, 64), 'groceries', pick(['Lidl', 'Billa', 'Tesco', 'Kaufland']));
    if (wd < 5 && r() < 0.65) t(d, amt(2.6, 4.4), 'coffee', pick(['Starbucks', 'Kava.bar', 'Starbucks']), { accountId: 'demo-card' });
    if (wd < 5 && r() < 0.4) t(d, amt(7, 13), 'eating-out', pick(['Bistro Central', 'Wok Box', 'Bageterie']));
    if (wd >= 4 && r() < 0.5) t(d, amt(18, 55), 'eating-out', pick(['Pizzeria Napoli', 'Sushi Ichiban', 'The Pub']), { accountId: 'demo-card' });
    if (r() < 0.12) t(d, amt(12, 90), 'shopping', pick(['Zara', 'Decathlon', 'Alza.sk', 'IKEA']), { accountId: 'demo-card' });
    if (wd < 5 && r() < 0.3) t(d, amt(1.2, 1.2), 'transport', 'City transit');
    if (r() < 0.05) t(d, amt(15, 45), 'fun', pick(['Cinema City', 'Concert tickets', 'Steam']));
    if (r() < 0.04) t(d, amt(8, 30), 'care', pick(['Barber', 'dm drogerie']));
    if (r() < 0.03) t(d, amt(9, 40), 'health', 'Dr.Max pharmacy');
  }
  // Card paid off from current on the 20th of each month: a transfer, not spending.
  for (let m = addMonths(start, 0); m <= today; m = addMonths(m, 1)) {
    const pay = `${m.slice(0, 8)}20`;
    if (pay > today) break;
    const owed = -txs.filter((x) => x.accountId === 'demo-card' && x.date < pay && x.date >= addMonths(pay, -1)).reduce((s, x) => s + x.amount, 0);
    if (owed <= 0) continue;
    const id = `demo-cc${pay}`;
    txs.push({ id: `${id}a`, date: pay, amount: -owed, accountId: 'demo-chk', transferId: id, payee: 'Card repayment', createdAt: now });
    txs.push({ id: `${id}b`, date: pay, amount: owed, accountId: 'demo-card', transferId: id, payee: 'Card repayment', createdAt: now });
  }
  // A couple of today's entries so Today isn't empty.
  t(today, -340, 'coffee', 'Starbucks', { accountId: 'demo-card' });

  const nextOn = (day: number) => {
    const d = `${today.slice(0, 8)}${String(day).padStart(2, '0')}`;
    return d > today ? d : addMonths(d, 1);
  };
  const recurring: Recurring[] = [
    { id: 'demo-salary', name: 'Salary', amount: 285000, accountId: 'demo-chk', categoryId: 'salary', cadence: 'monthly', nextDate: nextOn(1), anchorDay: 1, autoPost: false, active: true },
    { id: 'demo-rent', name: 'Rent', amount: -85000, accountId: 'demo-chk', categoryId: 'rent', cadence: 'monthly', nextDate: nextOn(1), anchorDay: 1, autoPost: false, active: true },
    { id: 'demo-netflix', name: 'Netflix', amount: -1299, accountId: 'demo-chk', categoryId: 'subscriptions', cadence: 'monthly', nextDate: nextOn(21), anchorDay: 21, autoPost: false, active: true },
    { id: 'demo-phone', name: 'Orange', amount: -1999, accountId: 'demo-chk', categoryId: 'phone', cadence: 'monthly', nextDate: nextOn(12), anchorDay: 12, autoPost: false, active: true },
    { id: 'demo-icloud', name: 'iCloud+', amount: -299, accountId: 'demo-card', categoryId: 'subscriptions', cadence: 'monthly', nextDate: addDays(today, 3), autoPost: false, active: true },
    { id: 'demo-ins', name: 'Home insurance', amount: -14400, accountId: 'demo-chk', categoryId: 'insurance', cadence: 'yearly', nextDate: addDays(today, 40), autoPost: false, active: true },
  ];
  const limits: Record<string, Cents> = {
    rent: 85000, groceries: 38000, utilities: 9000, transport: 4000, phone: 2000, health: 3000, insurance: 1200,
    'eating-out': 30000, coffee: 6000, shopping: 15000, fun: 12000, subscriptions: 3000, care: 3000,
    savings: 40000, investing: 25000, debt: 21000,
  };
  const goals: Goal[] = [
    { id: 'demo-g1', name: 'Emergency fund', target: 900000, accountId: 'demo-sav', by: addMonths(today, 10), createdAt: now },
    { id: 'demo-g2', name: 'Japan trip', target: 350000, saved: 120000, by: addMonths(today, 7), createdAt: now },
  ];
  const quickPayees: QuickPayee[] = [
    { id: 'demo-q1', payee: 'Starbucks', amount: -340, categoryId: 'coffee', accountId: 'demo-card' },
    { id: 'demo-q2', payee: 'Lidl', amount: -3500, categoryId: 'groceries', accountId: 'demo-chk' },
    { id: 'demo-q3', payee: 'City transit', amount: -120, categoryId: 'transport', accountId: 'demo-chk' },
  ];
  const wishes: Wish[] = [
    { id: 'demo-w1', name: 'AirPods Pro', amount: 27900, categoryId: 'shopping', createdAt: now - 20 * 3600e3, until: now + 28 * 3600e3, status: 'waiting' },
    { id: 'demo-w2', name: 'Espresso machine', amount: 44900, categoryId: 'shopping', createdAt: now - 20 * 86400e3, until: now - 18 * 86400e3, status: 'skipped', decidedAt: now - 17 * 86400e3 },
  ];
  const checkins: Checkin[] = [];
  for (const d of [addDays(today, -2), addDays(today, -9), addDays(today, -16)]) {
    if (!txs.some((x) => x.date === d && x.amount < 0 && !x.transferId && x.categoryId !== 'rent')) checkins.push({ date: d, noSpend: true });
  }
  const snapshots: Snapshot[] = [
    { id: `demo-inv:${addMonths(start, 2)}`, accountId: 'demo-inv', date: addMonths(start, 2), balance: 731000 },
    { id: `demo-inv:${addDays(today, -6)}`, accountId: 'demo-inv', date: addDays(today, -6), balance: 812000 },
  ];
  return { accounts, transactions: txs, recurring, limits, goals, quickPayees, wishes, checkins, snapshots, income: 285000 as Cents };
}
