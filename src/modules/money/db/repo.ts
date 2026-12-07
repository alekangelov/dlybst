import { budgetId } from '../domain/budget';
import { applyRules, importHash, type ImportRow } from '../domain/csv';
import { addDays, daysInMonth, type ISODate, toISO } from '../domain/dates';
import type { Suggestion } from '../domain/detect';
import { normPayee, VALUED_KINDS } from '../domain/ledger';
import { potBudgetId } from '../domain/pots';
import type { Cents } from '../domain/money';
import { autoPostDue, nextAfter, txFor } from '../domain/recurring';
import type { Account, Category, Goal, QuickPayee, Recurring, Snapshot, Transaction } from '../domain/types';
import { newWish } from '../domain/wishlist';
import { TABLES, type AppSettings, type BdgtDB } from './schema';
import { seedCategories, seedSettings } from './seed';

export const uid = () => crypto.randomUUID();
const today = () => toISO(new Date());

export interface NewTx {
  date: ISODate;
  amount: Cents;
  accountId: string;
  categoryId?: string;
  payee?: string;
  note?: string;
}

export interface OnboardingInput {
  currency: string;
  monthStartDay: number;
  income: Cents;
  accounts: { name: string; kind: Account['kind']; balance: Cents }[];
  /** categoryId → monthly limit (0 = no budget) */
  limits: Record<string, Cents>;
  bills: { name: string; amount: Cents; categoryId?: string; day: number; cadence: Recurring['cadence'] }[];
}

export type Repo = ReturnType<typeof makeRepo>;

export function makeRepo(db: BdgtDB) {
  async function ensureSeeded(now = today()): Promise<void> {
    if (await db.settings.get('main')) return;
    await db.transaction('rw', db.settings, db.categories, async () => {
      await db.categories.bulkPut(seedCategories());
      await db.settings.put(seedSettings(now));
    });
  }

  async function settings(): Promise<AppSettings> {
    const s = await db.settings.get('main');
    if (!s) throw new Error('Settings missing');
    return s;
  }

  const updateSettings = (patch: Partial<Omit<AppSettings, 'id'>>) => db.settings.update('main', patch);

  async function needsOnboarding(): Promise<boolean> {
    const s = await db.settings.get('main');
    return !s?.onboarded;
  }

  // ---------- transactions ----------

  async function addTransaction(t: NewTx, now = Date.now()): Promise<Transaction> {
    const tx: Transaction = { id: uid(), createdAt: now, ...clean(t) };
    await db.transactions.add(tx);
    return tx;
  }

  /** Both legs share a transferId. `categoryId` (e.g. Savings) goes on the outgoing leg. */
  async function addTransfer(from: string, to: string, amount: Cents, date: ISODate, extra: { categoryId?: string; note?: string } = {}, now = Date.now()): Promise<Transaction[]> {
    if (from === to) throw new Error('Pick two different accounts');
    const a = Math.abs(amount);
    const transferId = uid();
    const legs: Transaction[] = [
      { id: uid(), date, amount: -a, accountId: from, transferId, createdAt: now, ...(extra.categoryId ? { categoryId: extra.categoryId } : {}), ...(extra.note ? { note: extra.note } : {}) },
      { id: uid(), date, amount: a, accountId: to, transferId, createdAt: now, ...(extra.note ? { note: extra.note } : {}) },
    ];
    await db.transactions.bulkAdd(legs);
    return legs;
  }

  /** Edits one transaction; for a transfer, date and amount stay in sync on both legs. */
  async function updateTransaction(id: string, patch: Partial<Omit<Transaction, 'id' | 'transferId'>>): Promise<void> {
    await db.transaction('rw', db.transactions, async () => {
      const t = await db.transactions.get(id);
      if (!t) return;
      const next = clean({ ...t, ...patch }) as Transaction;
      await db.transactions.put(next);
      if (t.transferId && (patch.date !== undefined || patch.amount !== undefined)) {
        const other = (await db.transactions.where('transferId').equals(t.transferId).toArray()).find((x) => x.id !== id);
        if (other) await db.transactions.put({ ...other, date: next.date, amount: -next.amount });
      }
    });
  }

  /** Deletes a transaction (both legs of a transfer). Returns what was removed, for undo. */
  async function deleteTransaction(id: string): Promise<Transaction[]> {
    return db.transaction('rw', db.transactions, async () => {
      const t = await db.transactions.get(id);
      if (!t) return [];
      const all = t.transferId ? await db.transactions.where('transferId').equals(t.transferId).toArray() : [t];
      await db.transactions.bulkDelete(all.map((x) => x.id));
      return all;
    });
  }

  const restore = (txs: Transaction[]) => db.transactions.bulkPut(txs);

  // ---------- budgets ----------

  /** Per-period override; `undefined` removes it so the category default applies. */
  /** Period override. `currency`/`main` select a currency pot (default: main). */
  async function setBudget(period: ISODate, categoryId: string, limit: Cents | undefined, currency?: string, main?: string): Promise<void> {
    const foreign = currency !== undefined && main !== undefined && currency !== main;
    const id = foreign ? potBudgetId(currency, main, period, categoryId) : budgetId(period, categoryId);
    if (limit === undefined) await db.budgets.delete(id);
    else await db.budgets.put({ id, period, categoryId, limit, ...(foreign ? { currency } : {}) });
  }

  /** Default monthly limit of a category in one pot, without touching the other pots' limits. */
  async function setDefaultLimit(categoryId: string, limit: Cents | undefined, currency: string, main: string): Promise<void> {
    await db.transaction('rw', db.categories, async () => {
      const c = await db.categories.get(categoryId);
      if (!c) return;
      if (currency === main) {
        const { limit: _old, ...rest } = c;
        await db.categories.put(limit ? { ...rest, limit } : rest);
      } else {
        const by = { ...(c.limitsBy ?? {}) };
        if (limit) by[currency] = limit;
        else delete by[currency];
        await db.categories.put({ ...c, limitsBy: by });
      }
    });
  }

  /** Changes only the given fields (safe from a pot's view, whose categories carry that pot's limit). */
  async function patchCategory(id: string, patch: Partial<Omit<Category, 'id' | 'limit' | 'limitsBy'>>): Promise<void> {
    await db.categories.update(id, patch);
  }

  // ---------- categories & accounts ----------

  async function saveCategory(c: Omit<Category, 'id'> & { id?: string }): Promise<string> {
    const id = c.id ?? uid();
    const order = c.order ?? (await db.categories.count());
    await db.categories.put({ ...c, id, order });
    return id;
  }

  async function saveAccount(a: Omit<Account, 'id'> & { id?: string }): Promise<string> {
    const id = a.id ?? uid();
    const order = a.order ?? (await db.accounts.count());
    await db.accounts.put({ ...a, id, order });
    return id;
  }

  /** Records today's real balance: a snapshot for investments/loans, or an adjusting transaction for cash accounts. */
  async function setBalance(acc: Account, current: Cents, wanted: Cents, date = today(), now = Date.now()): Promise<void> {
    if (VALUED_KINDS.includes(acc.kind)) {
      await db.snapshots.put({ id: `${acc.id}:${date}`, accountId: acc.id, date, balance: wanted });
    } else if (wanted !== current) {
      await addTransaction({ date, amount: wanted - current, accountId: acc.id, payee: 'Balance adjustment' }, now);
    }
  }

  const saveSnapshot = (s: Omit<Snapshot, 'id'>) => db.snapshots.put({ ...s, id: `${s.accountId}:${s.date}` });

  // ---------- recurring ----------

  async function saveRecurring(r: Omit<Recurring, 'id'> & { id?: string }): Promise<string> {
    const id = r.id ?? uid();
    await db.recurring.put({ ...r, id, anchorDay: r.anchorDay ?? Number(r.nextDate.slice(8, 10)) });
    return id;
  }

  /** Posts the next occurrence now (or on its date) and advances the series. */
  async function markPaid(recId: string, date?: ISODate, now = Date.now()): Promise<void> {
    await db.transaction('rw', db.recurring, db.transactions, async () => {
      const r = await db.recurring.get(recId);
      if (!r) return;
      await db.transactions.put({ ...txFor(r, r.nextDate, now), ...(date ? { date } : {}) });
      await db.recurring.update(recId, { nextDate: nextAfter(r.nextDate, r.cadence, r.anchorDay) });
    });
  }

  async function skipOccurrence(recId: string): Promise<void> {
    const r = await db.recurring.get(recId);
    if (r) await db.recurring.update(recId, { nextDate: nextAfter(r.nextDate, r.cadence, r.anchorDay) });
  }

  /** Runs on boot: posts autoPost bills/income that came due. Idempotent. Returns how many were posted. */
  async function runAutoPost(day = today(), now = Date.now()): Promise<number> {
    return db.transaction('rw', db.recurring, db.transactions, async () => {
      const recs = await db.recurring.toArray();
      const { txs, next } = autoPostDue(recs, day, now);
      const existing = new Set((await db.transactions.bulkGet(txs.map((t) => t.id))).filter(Boolean).map((t) => t!.id));
      const fresh = txs.filter((t) => !existing.has(t.id));
      await db.transactions.bulkPut(fresh);
      for (const [id, nextDate] of next) await db.recurring.update(id, { nextDate });
      return fresh.length;
    });
  }

  async function acceptSuggestion(s: Suggestion): Promise<string> {
    return saveRecurring({ name: s.payee, amount: s.amount, accountId: s.accountId, cadence: s.cadence, nextDate: s.nextDate, autoPost: false, active: true, ...(s.categoryId ? { categoryId: s.categoryId } : {}) });
  }

  async function dismissSuggestion(key: string): Promise<void> {
    const s = await settings();
    await updateSettings({ dismissed: [...new Set([...s.dismissed, key])] });
  }

  // ---------- habits ----------

  async function toggleNoSpend(date: ISODate): Promise<boolean> {
    if (await db.checkins.get(date)) {
      await db.checkins.delete(date);
      return false;
    }
    await db.checkins.put({ date, noSpend: true });
    return true;
  }

  // ---------- wishlist ----------

  async function addWish(name: string, amount: Cents, categoryId?: string, now = Date.now()): Promise<string> {
    const s = await settings();
    const w = newWish(uid(), name, amount, now, categoryId, s.coolOffHours);
    await db.wishes.add(w);
    return w.id;
  }

  /** Bought → records the expense. Skipped → counts as saved by waiting. */
  async function decideWish(id: string, decision: 'bought' | 'skipped', accountId?: string, now = Date.now()): Promise<void> {
    await db.transaction('rw', db.wishes, db.transactions, async () => {
      const w = await db.wishes.get(id);
      if (!w || w.status !== 'waiting') return;
      await db.wishes.update(id, { status: decision, decidedAt: now });
      if (decision === 'bought' && accountId) {
        await db.transactions.add({ id: uid(), date: toISO(new Date(now)), amount: -w.amount, accountId, payee: w.name, createdAt: now, ...(w.categoryId ? { categoryId: w.categoryId } : {}) });
      }
    });
  }

  // ---------- goals ----------

  async function saveGoal(g: Omit<Goal, 'id' | 'createdAt'> & { id?: string; createdAt?: number }, now = Date.now()): Promise<string> {
    const id = g.id ?? uid();
    await db.goals.put({ ...g, id, createdAt: g.createdAt ?? now });
    return id;
  }

  // ---------- quick payees & rules ----------

  async function saveQuickPayee(q: Omit<QuickPayee, 'id'> & { id?: string }): Promise<string> {
    const id = q.id ?? uid();
    await db.quickPayees.put({ ...q, id });
    return id;
  }

  /** "Payee contains X → category". One rule per text. */
  async function rememberRule(payee: string, categoryId: string): Promise<void> {
    const contains = normPayee(payee);
    if (!contains) return;
    const existing = (await db.rules.toArray()).find((r) => r.contains === contains);
    await db.rules.put({ id: existing?.id ?? uid(), contains, categoryId });
  }

  // ---------- CSV import ----------

  async function existingHashes(): Promise<string[]> {
    const txs = await db.transactions.toArray();
    return txs.filter((t) => !t.transferId).map((t) => t.importHash ?? importHash(t.date, t.amount, t.payee));
  }

  /** Imports rows into one account; categories come from the row, else from the rules. */
  async function importRows(rows: (ImportRow & { categoryId?: string })[], accountId: string, now = Date.now()): Promise<number> {
    const rules = await db.rules.toArray();
    const txs: Transaction[] = rows.map((r) => {
      const categoryId = r.categoryId ?? applyRules(r.payee, rules);
      return { id: uid(), date: r.date, amount: r.amount, accountId, createdAt: now, importHash: r.hash, ...(r.payee ? { payee: r.payee } : {}), ...(r.note ? { note: r.note } : {}), ...(categoryId ? { categoryId } : {}) };
    });
    await db.transactions.bulkAdd(txs);
    return txs.length;
  }

  // ---------- onboarding ----------

  async function completeOnboarding(i: OnboardingInput, day = today()): Promise<void> {
    await db.transaction('rw', [db.settings, db.accounts, db.categories, db.recurring], async () => {
      // Running setup again keeps existing accounts and bills.
      const existing = (await db.accounts.toArray()).filter((a) => !a.archived);
      let spendAcc: string | undefined;
      if (existing.length) {
        const s = await db.settings.get('main');
        spendAcc = s?.defaultAccountId ?? existing.find((a) => a.kind === 'checking')?.id ?? existing[0]!.id;
      } else {
        const accIds: string[] = [];
        for (const [order, a] of i.accounts.entries()) {
          const id = uid();
          accIds.push(id);
          await db.accounts.put({ id, name: a.name, kind: a.kind, openingBalance: a.balance, openedOn: day, archived: false, order });
        }
        spendAcc = accIds[i.accounts.findIndex((a) => a.kind === 'checking')] ?? accIds[0];
      }
      const billNames = new Set((await db.recurring.toArray()).map((r) => r.name.toLowerCase()));
      for (const c of await db.categories.toArray()) {
        const limit = i.limits[c.id];
        const { limit: _old, ...rest } = c;
        await db.categories.put(limit ? { ...rest, limit } : rest);
      }
      for (const b of i.bills) {
        if (!spendAcc || !b.amount || billNames.has(b.name.toLowerCase())) continue;
        const [y, m] = day.split('-').map(Number) as [number, number];
        let next = `${day.slice(0, 8)}${String(Math.min(b.day, daysInMonth(y, m - 1))).padStart(2, '0')}`;
        if (next < day) next = nextAfter(next, b.cadence, b.day);
        await db.recurring.put({ id: uid(), name: b.name, amount: -Math.abs(b.amount), accountId: spendAcc, cadence: b.cadence, nextDate: next, anchorDay: b.day, autoPost: true, active: true, ...(b.categoryId ? { categoryId: b.categoryId } : {}) });
      }
      await db.settings.update('main', {
        currency: i.currency,
        monthStartDay: i.monthStartDay,
        income: i.income,
        onboarded: true,
        startedOn: day,
        ...(spendAcc ? { defaultAccountId: spendAcc } : {}),
      });
    });
  }

  // ---------- data ----------

  async function wipe(): Promise<void> {
    await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
      for (const t of TABLES) await db.table(t).clear();
    });
    await ensureSeeded();
  }

  async function celebrate(ids: string[], now = Date.now()): Promise<void> {
    const s = await settings();
    const have = new Set((s.celebrated ?? []).map((c) => c.id));
    await updateSettings({ celebrated: [...(s.celebrated ?? []), ...ids.filter((id) => !have.has(id)).map((id) => ({ id, at: now }))] });
  }

  /** A demo month of data for screenshots and kicking the tyres. */
  async function loadDemo(day = today(), now = Date.now()): Promise<void> {
    const { demoData } = await import('./demo');
    const d = demoData(day, now);
    await db.transaction('rw', [db.settings, db.accounts, db.categories, db.transactions, db.recurring, db.goals, db.quickPayees, db.wishes, db.checkins, db.snapshots], async () => {
      await db.accounts.bulkPut(d.accounts);
      for (const [id, limit] of Object.entries(d.limits)) await db.categories.update(id, { limit });
      await db.transactions.bulkPut(d.transactions);
      await db.recurring.bulkPut(d.recurring);
      await db.goals.bulkPut(d.goals);
      await db.quickPayees.bulkPut(d.quickPayees);
      await db.wishes.bulkPut(d.wishes);
      await db.checkins.bulkPut(d.checkins);
      await db.snapshots.bulkPut(d.snapshots);
      await db.settings.update('main', { onboarded: true, income: d.income, startedOn: addDays(day, -120), defaultAccountId: 'demo-chk', celebrated: undefined });
    });
  }

  return {
    db,
    ensureSeeded,
    settings,
    updateSettings,
    needsOnboarding,
    addTransaction,
    addTransfer,
    updateTransaction,
    deleteTransaction,
    restore,
    setBudget,
    setDefaultLimit,
    patchCategory,
    saveCategory,
    saveAccount,
    setBalance,
    saveSnapshot,
    saveRecurring,
    markPaid,
    skipOccurrence,
    runAutoPost,
    acceptSuggestion,
    dismissSuggestion,
    toggleNoSpend,
    addWish,
    decideWish,
    saveGoal,
    saveQuickPayee,
    rememberRule,
    existingHashes,
    importRows,
    completeOnboarding,
    wipe,
    celebrate,
    loadDemo,
  };
}

/** Drops undefined/empty optional fields so records stay tidy. */
function clean<T extends object>(o: T): T {
  const out = { ...o } as Record<string, unknown>;
  for (const k of Object.keys(out)) if (out[k] === undefined || out[k] === '') delete out[k];
  return out as T;
}
