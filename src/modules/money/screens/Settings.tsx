import {
  Archive, ArrowRightLeft, Banknote, CalendarClock, ChevronRight, Database, Download, FileUp, Hourglass, Landmark, ListFilter, Plus, Repeat,
  RotateCcw, Smartphone, Sparkles, Star, Tags, Target, Trash2, Upload, Wallet,
} from 'lucide-react';
import { Coins } from 'lucide-react';
import { accCurrency, potCurrencies } from '../domain/pots';
import { type ReactNode, useRef, useState } from 'react';
import { transactionsCsv } from '../db/csvExport';
import { exportBackupFile } from '../db/exportFile';
import { importData, parseBackup } from '../db/backup';
import { addDays, fmtDay, type ISODate } from '../domain/dates';
import { goalProgress, monthlyPace } from '../domain/goals';
import { balanceAt, HOLDING_KINDS, VALUED_KINDS } from '../domain/ledger';
import { CURRENCIES, Money, type Cents } from '../domain/money';
import type { AccountKind, Cadence, Category, CategoryGroup, Goal, Recurring } from '../domain/types';
import { go, href } from '../router';
import { db, repo } from '../store';
import { CATEGORY_ICONS } from '../ui/icons';
import { Amount, CatBadge, Chips, Empty, Header, MoneyInput, NumInput, Segmented, TextInput, Toggle } from '../ui/kit';
import { toast } from '../ui/toast';
import { goalCurrent } from './gamify';
import type { Model } from './model';
import { Picker } from './TxEdit';

const KINDS: { value: AccountKind; label: string }[] = [
  { value: 'checking', label: 'Current' },
  { value: 'cash', label: 'Cash' },
  { value: 'savings', label: 'Savings' },
  { value: 'credit', label: 'Credit card' },
  { value: 'investment', label: 'Investment' },
  { value: 'loan', label: 'Loan / mortgage' },
  { value: 'property', label: 'Real estate' },
  { value: 'land', label: 'Land' },
  { value: 'vehicle', label: 'Vehicle' },
  { value: 'asset', label: 'Other asset' },
];
const GROUPS: { value: CategoryGroup; label: string }[] = [
  { value: 'needs', label: 'Needs' },
  { value: 'wants', label: 'Wants' },
  { value: 'savings', label: 'Savings' },
  { value: 'income', label: 'Income' },
];

export function Settings({ m, path }: { m: Model; path: string[] }) {
  const [section, id] = path;
  switch (section) {
    case 'accounts': return id ? <AccountEdit m={m} id={id} /> : <Accounts m={m} />;
    case 'categories': return id ? <CategoryEdit m={m} id={id} /> : <Categories m={m} />;
    case 'recurring': return id ? <RecurringEdit m={m} id={id} /> : <RecurringList m={m} />;
    case 'goals': return id ? <GoalEdit m={m} id={id} /> : <Goals m={m} />;
    case 'quick': return <QuickPayees m={m} />;
    case 'rules': return <Rules m={m} />;
    case 'general': return <General m={m} />;
    case 'shortcuts': return <Shortcuts />;
    case 'currencies': return <Currencies m={m} />;
    default: return <Home m={m} />;
  }
}

function IRow({ to, icon, label, value }: { to: string; icon: ReactNode; label: string; value?: ReactNode }) {
  return (
    <a className="list-row" href={href(to)}>
      <span className="s-ilabel grow"><span className="s-ic">{icon}</span>{label}</span>
      {value !== undefined && <span className="muted small num">{value}</span>}
      <ChevronRight className="chev" />
    </a>
  );
}

function Home({ m }: { m: Model }) {
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const budgeted = m.activeCats.filter((c) => c.limit).length;
  return (
    <div className="screen">
      <Header backTo="" backLabel="Today" title="Settings" />
      <section className="s-group">
        <div className="card flush">
          <IRow to="settings/accounts" icon={<Wallet />} label="Accounts" value={m.activeAccounts.length} />
          <IRow to="settings/categories" icon={<Tags />} label="Categories & budgets" value={`${budgeted} budgeted`} />
          <IRow to="settings/recurring" icon={<Repeat />} label="Bills & income" value={m.recurring.filter((r) => r.active).length} />
          <IRow to="settings/goals" icon={<Target />} label="Savings goals" value={m.goals.filter((g) => !g.doneAt).length} />
        </div>
      </section>
      <section className="s-group">
        <div className="card flush">
          <IRow to="settings/general" icon={<CalendarClock />} label="Payday & income" value={`${m.currency} · ${ordinal(m.startDay)}`} />
          <IRow to="settings/currencies" icon={<Coins />} label="Currencies" value={potCurrencies(m.accounts, m.currency).join(' · ')} />
          <IRow to="settings/quick" icon={<Star />} label="Quick payees" value={m.quickPayees.length} />
          <IRow to="settings/rules" icon={<ListFilter />} label="Category rules" value={m.rules.length} />
          <IRow to="wishlist" icon={<Hourglass />} label="Wishlist" value={m.wishes.filter((w) => w.status === 'waiting').length} />
          <IRow to="settings/shortcuts" icon={<Smartphone />} label="iPhone Shortcuts" />
        </div>
      </section>
      <section className="s-group">
        <div className="eyebrow s-cap">Data</div>
        <div className="card flush">
          <button type="button" className="list-row s-action" onClick={() => exportBackupFile(db).then((ok) => ok && toast('Backup exported')).catch((e: Error) => toast(e.message))}>
            <Download size={20} /><span className="grow">Export backup</span>
            <span className="muted small">{m.settings.lastBackupAt ? fmtDay(new Date(m.settings.lastBackupAt).toISOString().slice(0, 10)) : 'Never'}</span>
          </button>
          <button type="button" className="list-row s-action" onClick={() => file.current?.click()}>
            <Upload size={20} /><span className="grow">Restore backup</span>
          </button>
          <a className="list-row s-action" href={href('import')}>
            <FileUp size={20} /><span className="grow">Import bank CSV</span><ChevronRight className="chev" />
          </a>
          <button
            type="button"
            className="list-row s-action"
            onClick={() => {
              const blob = new Blob([transactionsCsv(m.transactions, m.accounts, m.categories)], { type: 'text/csv' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = `bdgt-transactions-${m.today}.csv`;
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
            }}
          >
            <Database size={20} /><span className="grow">Export transactions (CSV)</span>
          </button>
          {m.transactions.length === 0 && m.accounts.length === 0 && (
            <button type="button" className="list-row s-action" onClick={() => repo.loadDemo().then(() => go(''))}>
              <Sparkles size={20} /><span className="grow">Load demo data</span>
            </button>
          )}
          <button type="button" className="list-row s-action" onClick={() => repo.updateSettings({ onboarded: false })}>
            <RotateCcw size={20} /><span className="grow">Run setup again</span>
          </button>
          <button
            type="button"
            className="list-row s-action danger-text"
            onClick={async () => {
              if (!confirm('Erase all accounts, transactions, budgets and goals on this device? This cannot be undone. Export a backup first if unsure.')) return;
              await repo.wipe();
              go('');
            }}
          >
            <Trash2 size={20} /><span className="grow">Erase everything</span>
          </button>
        </div>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              const parsed = parseBackup(await f.text());
              if (!confirm(`Replace everything on this device with the backup from ${parsed.exportedAt.slice(0, 10)}?`)) return;
              await importData(db, parsed);
              setMsg('Backup restored.');
            } catch (err) {
              setMsg((err as Error).message);
            }
          }}
        />
        {msg && <div className="s-msg small">{msg}</div>}
        <div className="s-foot">Everything stays on this phone. No accounts, no servers, no tracking. Back up now and then.</div>
      </section>
    </div>
  );
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;

// ---------------- accounts ----------------

function Accounts({ m }: { m: Model }) {
  const list = (archived: boolean) => m.accounts.filter((a) => a.archived === archived);
  return (
    <div className="screen">
      <Header backTo="settings" backLabel="Settings" title="Accounts" />
      <section className="s-group">
        <div className="card flush">
          {list(false).map((a) => (
            <a key={a.id} className="list-row" href={href(`settings/accounts/${a.id}`)}>
              <span className="grow">
                {a.name}
                <div className="s-sub">{KINDS.find((k) => k.value === a.kind)?.label}{m.settings.defaultAccountId === a.id ? ' · default' : ''}</div>
              </span>
              <b className="num"><Amount c={m.balances.get(a.id) ?? 0} currency={accCurrency(a, m.currency)} /></b>
              <ChevronRight className="chev" />
            </a>
          ))}
          <a className="list-row s-add" href={href('settings/accounts/new')}><Plus size={20} /> New account</a>
        </div>
        <div className="s-foot">
          {potCurrencies(m.accounts, m.currency).length === 1 ? <>Net worth <Amount c={m.netWorth.net} currency={m.currency} className="plain" />. </> : 'Each currency has its own net worth in Stats. '}
          Investments, loans, real estate, land and vehicles: update the value now and then; it’s a dated valuation, not a transaction.
        </div>
      </section>
      {list(true).length > 0 && (
        <section className="s-group">
          <div className="eyebrow s-cap">Archived</div>
          <div className="card flush">
            {list(true).map((a) => <a key={a.id} className="list-row" href={href(`settings/accounts/${a.id}`)}><span className="grow muted">{a.name}</span><ChevronRight className="chev" /></a>)}
          </div>
        </section>
      )}
    </div>
  );
}

function AccountEdit({ m, id }: { m: Model; id: string }) {
  const isNew = id === 'new';
  const [draft, setDraft] = useState<{ name: string; kind: AccountKind; balance: Cents | undefined; currency: string }>({ name: '', kind: 'checking', balance: undefined, currency: m.currency });
  const a = m.accIndex.get(id);
  if (isNew) {
    return (
      <div className="screen">
        <Header backTo="settings/accounts" backLabel="Accounts" title="New account" />
        <section className="s-group">
          <div className="card flush">
            <div className="list-row s-row"><span className="grow">Name</span><span className="s-text"><input className="input text" value={draft.name} placeholder="Current" aria-label="Name" onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></span></div>
            <Picker label="Type" value={draft.kind} onChange={(v) => setDraft({ ...draft, kind: v as AccountKind })} options={KINDS} />
            <Picker label="Currency" sub={draft.currency === m.currency ? 'Main currency' : 'Its own pot: own safe to spend and budgets'} value={draft.currency} onChange={(v) => setDraft({ ...draft, currency: v })} options={CURRENCY_OPTIONS} />
            <div className="list-row s-row"><span className="grow">{HOLDING_KINDS.includes(draft.kind) ? 'Value today' : 'Balance today'}<div className="s-sub">{draft.kind === 'loan' || draft.kind === 'credit' ? 'What you owe' : HOLDING_KINDS.includes(draft.kind) ? 'What it’s worth now' : 'What’s in it now'}</div></span><span className="s-num"><MoneyInput value={draft.balance} label="Balance" placeholder="0" onCommit={(v) => setDraft({ ...draft, balance: v })} /><span className="s-unit">{Money.symbol(draft.currency)}</span></span></div>
          </div>
        </section>
        <button
          type="button"
          className="btn primary block"
          disabled={!draft.name.trim()}
          onClick={async () => {
            const owed = draft.kind === 'loan' || draft.kind === 'credit';
            const bal = Math.abs(draft.balance ?? 0) * (owed ? -1 : 1);
            await repo.saveAccount({ name: draft.name.trim(), kind: draft.kind, openingBalance: bal, openedOn: m.today, archived: false, ...(draft.currency !== m.currency ? { currency: draft.currency } : {}) });
            go('settings/accounts');
          }}
        >
          Add account
        </button>
      </div>
    );
  }
  if (!a) return <NotFound back="settings/accounts" />;
  const bal = m.balances.get(a.id) ?? 0;
  const owed = a.kind === 'loan' || a.kind === 'credit';
  const cur = accCurrency(a, m.currency);
  return (
    <div className="screen">
      <Header backTo="settings/accounts" backLabel="Accounts" eyebrow={KINDS.find((k) => k.value === a.kind)?.label} title={a.name} />
      <section className="s-group">
        <div className="card flush">
          <div className="list-row s-row"><span className="grow">Name</span><span className="s-text"><TextInput value={a.name} label="Name" onCommit={(v) => repo.saveAccount({ ...a, name: v })} /></span></div>
          <Picker label="Type" value={a.kind} onChange={(v) => repo.saveAccount({ ...a, kind: v as AccountKind })} options={KINDS} />
          <Picker label="Currency" sub="Changing it relabels the amounts; nothing is converted" value={cur} onChange={(v) => { const { currency: _c, ...rest } = a; void repo.saveAccount(v === m.currency ? rest : { ...rest, currency: v }); }} options={CURRENCY_OPTIONS} />
          <div className="list-row s-row">
            <span className="grow">{HOLDING_KINDS.includes(a.kind) ? 'Value now' : 'Balance now'}<div className="s-sub">{VALUED_KINDS.includes(a.kind) ? 'Saved as a dated valuation' : 'Adds an adjustment if it differs'}</div></span>
            <span className="s-num"><MoneyInput value={owed ? -bal : bal} label="Balance now" onCommit={(v) => v !== undefined && repo.setBalance(a, bal, owed ? -Math.abs(v) : v).then(() => toast('Balance updated'))} /><span className="s-unit">{Money.symbol(cur)}</span></span>
          </div>
          <div className="list-row s-row"><span className="grow">Default for new entries</span><Toggle checked={m.settings.defaultAccountId === a.id} label="Default account" onChange={(v) => repo.updateSettings({ defaultAccountId: v ? a.id : undefined })} /></div>
          <div className="list-row s-row"><span className="grow">Archived<div className="s-sub">Hidden from pickers and net worth</div></span><Toggle checked={a.archived} label="Archived" onChange={(v) => repo.saveAccount({ ...a, archived: v })} /></div>
        </div>
      </section>
      <section className="s-group">
        <div className="eyebrow s-cap">Balance history</div>
        <div className="card flush">
          {m.snapshots.filter((s) => s.accountId === a.id).sort((x, y) => (x.date < y.date ? 1 : -1)).slice(0, 12).map((s) => (
            <div key={s.id} className="list-row s-row"><span className="grow">{fmtDay(s.date)}</span><span className="num"><Amount c={s.balance} currency={cur} /></span><button type="button" className="icon-btn plain s-del" aria-label="Delete snapshot" onClick={() => db.snapshots.delete(s.id)}><Trash2 /></button></div>
          ))}
          <div className="list-row s-row"><span className="grow muted">Opened {a.openedOn ? fmtDay(a.openedOn) : ''}</span><span className="num muted"><Amount c={a.openingBalance} currency={cur} /></span></div>
        </div>
      </section>
    </div>
  );
}

// ---------------- categories ----------------

function Categories({ m }: { m: Model }) {
  return (
    <div className="screen">
      <Header backTo="settings" backLabel="Settings" title="Categories" />
      {GROUPS.map((g) => {
        const cats = m.categories.filter((c) => c.group === g.value && !c.archived);
        const total = cats.reduce((s, c) => s + (c.limit ?? 0), 0);
        return (
          <section key={g.value} className="s-group">
            <div className="eyebrow s-cap">{g.label}{g.value !== 'income' && total ? ` · ${Money.format(total, m.currency, { whole: true })}/mo` : ''}{potCurrencies(m.accounts, m.currency).length > 1 ? ` · ${m.currency}` : ''}</div>
            <div className="card flush">
              {cats.map((c) => (
                <div key={c.id} className="list-row s-row">
                  <a href={href(`settings/categories/${c.id}`)} className="s-ilabel grow" style={{ minHeight: 44 }}><CatBadge icon={c.icon} size="sm" />{c.name}{c.rollover && g.value !== 'income' ? <span className="chip" style={{ marginLeft: 4 }}>rolls</span> : null}</a>
                  {g.value !== 'income' && (
                    <span className="s-num"><MoneyInput value={c.limit} label={`${c.name} monthly limit`} placeholder="—" onCommit={(v) => repo.saveCategory({ ...c, limit: v || undefined })} /><span className="s-unit">{Money.symbol(m.currency)}</span></span>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })}
      <a className="btn secondary block" href={href('settings/categories/new')}><Plus size={18} /> New category</a>
      {m.categories.some((c) => c.archived) && (
        <section className="s-group">
          <div className="eyebrow s-cap">Archived</div>
          <div className="card flush">
            {m.categories.filter((c) => c.archived).map((c) => <a key={c.id} className="list-row" href={href(`settings/categories/${c.id}`)}><span className="grow muted">{c.name}</span><ChevronRight className="chev" /></a>)}
          </div>
        </section>
      )}
      {m.settings.income ? <div className="s-foot">Budgeted {Money.format(m.categories.filter((c) => !c.archived && c.group !== 'income').reduce((s, c) => s + (c.limit ?? 0), 0), m.currency, { whole: true })} of {Money.format(m.settings.income, m.currency, { whole: true })} monthly income.</div> : null}
    </div>
  );
}

function CategoryEdit({ m, id }: { m: Model; id: string }) {
  const isNew = id === 'new';
  const existing = m.catIndex.get(id);
  const [draft, setDraft] = useState<Omit<Category, 'id'>>({ name: '', icon: 'circle', group: 'wants', archived: false });
  if (!isNew && !existing) return <NotFound back="settings/categories" />;
  const c = isNew ? draft : existing!;
  const set = (patch: Partial<Category>) => (isNew ? setDraft({ ...draft, ...patch }) : repo.saveCategory({ ...existing!, ...patch }));
  return (
    <div className="screen">
      <Header backTo="settings/categories" backLabel="Categories" title={isNew ? 'New category' : c.name} right={<CatBadge icon={c.icon} />} />
      <section className="s-group">
        <div className="card flush">
          <div className="list-row s-row"><span className="grow">Name</span><span className="s-text">{isNew ? <input className="input text" value={draft.name} aria-label="Name" placeholder="Pets" onChange={(e) => set({ name: e.target.value })} /> : <TextInput value={c.name} label="Name" onCommit={(v) => set({ name: v })} />}</span></div>
          <div className="list-row s-row s-pad" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <span>Group</span>
            <Chips label="Group" value={c.group} onChange={(v) => set({ group: v })} options={GROUPS} />
          </div>
          {c.group !== 'income' && (
            <>
              <div className="list-row s-row"><span className="grow">Monthly limit</span><span className="s-num"><MoneyInput value={c.limit} label="Monthly limit" placeholder="—" onCommit={(v) => set({ limit: v || undefined })} /><span className="s-unit">{Money.symbol(m.currency)}</span></span></div>
              <div className="list-row s-row"><span className="grow">Roll over<div className="s-sub">Unused money carries to next period</div></span><Toggle checked={!!c.rollover} label="Roll over" onChange={(v) => set({ rollover: v })} /></div>
            </>
          )}
          {!isNew && <div className="list-row s-row"><span className="grow">Archived</span><Toggle checked={c.archived} label="Archived" onChange={(v) => set({ archived: v })} /></div>}
        </div>
      </section>
      <section className="s-group">
        <div className="eyebrow s-cap">Icon</div>
        <div className="card">
          <div className="icon-pick">
            {Object.entries(CATEGORY_ICONS).map(([name, I]) => (
              <button key={name} type="button" aria-label={name} aria-pressed={c.icon === name} onClick={() => set({ icon: name })}><I /></button>
            ))}
          </div>
        </div>
      </section>
      {isNew && (
        <button type="button" className="btn primary block" disabled={!draft.name.trim()} onClick={async () => { await repo.saveCategory({ ...draft, name: draft.name.trim() }); go('settings/categories'); }}>
          Add category
        </button>
      )}
    </div>
  );
}

// ---------------- recurring ----------------

function RecurringList({ m }: { m: Model }) {
  const list = [...m.recurring].sort((a, b) => Number(b.active) - Number(a.active) || (a.nextDate < b.nextDate ? -1 : 1));
  return (
    <div className="screen">
      <Header backTo="settings" backLabel="Settings" title="Bills & income" />
      <section className="s-group">
        <div className="card flush">
          {list.length ? list.map((r) => (
            <a key={r.id} className="list-row" href={href(`settings/recurring/${r.id}`)}>
              <span className="grow">
                <span className={r.active ? '' : 'muted'}>{r.name}</span>
                <div className="s-sub">{r.active ? `${r.cadence} · next ${fmtDay(r.nextDate)}${r.autoPost ? ' · auto' : ''}` : 'paused'}</div>
              </span>
              <b className="num"><Amount c={r.amount} currency={accCurrency(m.accIndex.get(r.accountId) ?? {}, m.currency)} sign={r.amount > 0} /></b>
              <ChevronRight className="chev" />
            </a>
          )) : <div className="s-pad"><Empty title="No bills yet" text="Rent, phone, subscriptions, salary." /></div>}
          <a className="list-row s-add" href={href('settings/recurring/new')}><Plus size={20} /> New</a>
        </div>
        <div className="s-foot">Bills count as fixed costs: their categories leave pace tracking and safe-to-spend sets their money aside until they’re paid. Auto-post adds the transaction on its date when you open the app.</div>
      </section>
    </div>
  );
}

function RecurringEdit({ m, id }: { m: Model; id: string }) {
  const isNew = id === 'new';
  const existing = m.recurring.find((r) => r.id === id);
  const defAcc = m.settings.defaultAccountId ?? m.moneyAccounts[0]?.id ?? '';
  const [draft, setDraft] = useState<Omit<Recurring, 'id'>>({ name: '', amount: 0, accountId: defAcc, cadence: 'monthly', nextDate: addDays(m.today, 1), autoPost: true, active: true });
  const [dir, setDir] = useState<1 | -1>(existing && existing.amount > 0 ? 1 : -1);
  if (!isNew && !existing) return <NotFound back="settings/recurring" />;
  const r = isNew ? draft : existing!;
  const set = (patch: Partial<Recurring>) => (isNew ? setDraft({ ...draft, ...patch }) : repo.saveRecurring({ ...existing!, ...patch }));
  const sign = dir;
  const cats = m.activeCats.filter((c) => (sign > 0 ? c.group === 'income' : c.group !== 'income'));
  return (
    <div className="screen">
      <Header backTo="settings/recurring" backLabel="Bills" title={isNew ? 'New recurring' : r.name} />
      <section className="s-group">
        <div className="card flush">
          <div className="list-row s-row"><span className="grow">Type</span><Segmented label="Type" value={sign > 0 ? 'in' : 'out'} onChange={(v) => {
            const d = v === 'in' ? 1 : -1;
            setDir(d);
            void set({ amount: Math.abs(r.amount) * d, categoryId: undefined });
          }} options={[{ value: 'out', label: 'Bill' }, { value: 'in', label: 'Income' }]} /></div>
          <div className="list-row s-row"><span className="grow">Name</span><span className="s-text">{isNew ? <input className="input text" value={draft.name} aria-label="Name" placeholder="Netflix" onChange={(e) => set({ name: e.target.value })} /> : <TextInput value={r.name} label="Name" onCommit={(v) => set({ name: v })} />}</span></div>
          <div className="list-row s-row"><span className="grow">Amount</span><span className="s-num"><MoneyInput value={Math.abs(r.amount) || undefined} label="Amount" placeholder="0" onCommit={(v) => set({ amount: Math.abs(v ?? 0) * sign })} /><span className="s-unit">{Money.symbol(accCurrency(m.accIndex.get(r.accountId) ?? {}, m.currency))}</span></span></div>
          <Picker label="Repeats" value={r.cadence} onChange={(v) => set({ cadence: v as Cadence })} options={[{ value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }]} />
          <div className="list-row s-row"><span className="grow">Next date</span><input className="input s-date" type="date" aria-label="Next date" value={r.nextDate} onChange={(e) => e.target.value && set({ nextDate: e.target.value as ISODate, anchorDay: Number(e.target.value.slice(8)) })} /></div>
          <Picker label="Account" value={r.accountId} onChange={(v) => set({ accountId: v })} options={m.moneyAccounts.map((a) => ({ value: a.id, label: a.name }))} />
          <Picker label="Category" value={r.categoryId ?? ''} onChange={(v) => set({ categoryId: v || undefined })} options={[{ value: '', label: 'None' }, ...cats.map((c) => ({ value: c.id, label: c.name }))]} />
          <div className="list-row s-row"><span className="grow">Auto-post<div className="s-sub">Log it on the date without asking</div></span><Toggle checked={r.autoPost} label="Auto-post" onChange={(v) => set({ autoPost: v })} /></div>
          {!isNew && <div className="list-row s-row"><span className="grow">Active</span><Toggle checked={r.active} label="Active" onChange={(v) => set({ active: v })} /></div>}
        </div>
      </section>
      {isNew ? (
        <button type="button" className="btn primary block" disabled={!draft.name.trim() || !draft.amount || !draft.accountId} onClick={async () => { await repo.saveRecurring({ ...draft, name: draft.name.trim() }); go('settings/recurring'); }}>
          Save
        </button>
      ) : (
        <div className="card flush">
          <button type="button" className="list-row s-action" onClick={() => repo.markPaid(id, r.nextDate > m.today ? m.today : r.nextDate).then(() => toast('Posted'))}><Banknote size={20} /><span className="grow">Post next ({fmtDay(r.nextDate)}) now</span></button>
          <button type="button" className="list-row s-action" onClick={() => repo.skipOccurrence(id).then(() => toast('Skipped one'))}><ArrowRightLeft size={20} /><span className="grow">Skip next occurrence</span></button>
          <button type="button" className="list-row s-action danger-text" onClick={async () => { await db.recurring.delete(id); go('settings/recurring'); }}><Trash2 size={20} /><span className="grow">Delete</span></button>
        </div>
      )}
    </div>
  );
}

// ---------------- goals ----------------

function Goals({ m }: { m: Model }) {
  return (
    <div className="screen">
      <Header backTo="settings" backLabel="Settings" title="Goals" />
      <section className="s-group">
        <div className="card flush">
          {m.goals.length ? m.goals.map((g) => {
            const p = goalProgress(goalCurrent(m, g), g.target, m.today, g.by);
            return (
              <a key={g.id} className="list-row" href={href(`settings/goals/${g.id}`)}>
                <span className="grow">{g.name}<div className="s-sub">{g.doneAt || p.done ? 'Reached' : `${Math.round(p.pct * 100)}% · ${Money.format(p.left, m.currency, { whole: true })} to go`}</div></span>
                <ChevronRight className="chev" />
              </a>
            );
          }) : <div className="s-pad"><Empty title="No goals yet" text="Emergency fund, a trip, a deposit." /></div>}
          <a className="list-row s-add" href={href('settings/goals/new')}><Plus size={20} /> New goal</a>
        </div>
      </section>
    </div>
  );
}

function GoalEdit({ m, id }: { m: Model; id: string }) {
  const isNew = id === 'new';
  const existing = m.goals.find((g) => g.id === id);
  const [draft, setDraft] = useState<Omit<Goal, 'id' | 'createdAt'>>({ name: '', target: 0 });
  const [add, setAdd] = useState<Cents | undefined>();
  if (!isNew && !existing) return <NotFound back="settings/goals" />;
  const g = isNew ? draft : existing!;
  const set = (patch: Partial<Goal>) => (isNew ? setDraft({ ...draft, ...patch }) : repo.saveGoal({ ...existing!, ...patch }));
  const cur = isNew ? 0 : goalCurrent(m, existing!);
  const pace = g.accountId ? monthlyPace(paceSeries(m, g.accountId)) : undefined;
  const p = goalProgress(cur, g.target, m.today, g.by, pace);
  return (
    <div className="screen">
      <Header backTo="settings/goals" backLabel="Goals" title={isNew ? 'New goal' : g.name} />
      {!isNew && (
        <div className="card">
          <div className="safe-num" style={{ fontSize: 36 }}><Amount c={cur} currency={m.currency} whole="always" count /></div>
          <div className="small muted">of {Money.format(g.target, m.currency, { whole: true })} · {Math.round(p.pct * 100)}%</div>
          {p.eta && <div className="small" style={{ marginTop: 8 }}>At your recent pace: {fmtDay(p.eta)} {p.eta.slice(0, 4)}{p.onPace === false ? <span className="warn-text"> · behind the deadline</span> : ''}</div>}
          {p.perMonth !== undefined && <div className="small muted">Needs {Money.format(p.perMonth, m.currency, { whole: true })}/month to make {fmtDay(g.by!)} {g.by!.slice(0, 4)}.</div>}
        </div>
      )}
      <section className="s-group">
        <div className="card flush">
          <div className="list-row s-row"><span className="grow">Name</span><span className="s-text">{isNew ? <input className="input text" value={draft.name} aria-label="Name" placeholder="Emergency fund" onChange={(e) => set({ name: e.target.value })} /> : <TextInput value={g.name} label="Name" onCommit={(v) => set({ name: v })} />}</span></div>
          <div className="list-row s-row"><span className="grow">Target</span><span className="s-num"><MoneyInput value={g.target || undefined} label="Target" placeholder="0" onCommit={(v) => set({ target: v ?? 0 })} /><span className="s-unit">{Money.symbol(m.currency)}</span></span></div>
          <div className="list-row s-row"><span className="grow">By<div className="s-sub">Optional</div></span><input className="input s-date" type="date" aria-label="Deadline" value={g.by ?? ''} onChange={(e) => set({ by: (e.target.value || undefined) as ISODate | undefined })} /></div>
          <Picker label="Track" sub={g.accountId ? 'Progress = this account’s balance' : 'Add money by hand'} value={g.accountId ?? ''} onChange={(v) => set({ accountId: v || undefined })} options={[{ value: '', label: 'By hand' }, ...m.activeAccounts.filter((a) => a.kind === 'savings' || a.kind === 'investment' || a.kind === 'cash' || a.kind === 'checking').map((a) => ({ value: a.id, label: a.name }))]} />
        </div>
      </section>
      {!isNew && !g.accountId && (
        <div className="row">
          <MoneyInput value={add} label="Add to goal" placeholder="Amount" onCommit={setAdd} />
          <button type="button" className="btn secondary" disabled={!add} onClick={() => { void set({ saved: (g.saved ?? 0) + (add ?? 0) }); setAdd(undefined); toast('Added'); }}>Add</button>
        </div>
      )}
      {isNew ? (
        <button type="button" className="btn primary block" disabled={!draft.name.trim() || !draft.target} onClick={async () => { await repo.saveGoal({ ...draft, name: draft.name.trim() }); go('settings/goals'); }}>Save goal</button>
      ) : (
        <div className="card flush">
          <button type="button" className="list-row s-action" onClick={() => set({ doneAt: g.doneAt ? undefined : Date.now() })}><Archive size={20} /><span className="grow">{g.doneAt ? 'Reopen' : 'Mark done'}</span></button>
          <button type="button" className="list-row s-action danger-text" onClick={async () => { await db.goals.delete(id); go('settings/goals'); }}><Trash2 size={20} /><span className="grow">Delete goal</span></button>
        </div>
      )}
    </div>
  );
}

/** Balance of an account at month ends over the last 3 months, for the goal's pace. */
function paceSeries(m: Model, accountId: string) {
  const a = m.accIndex.get(accountId);
  if (!a) return [];
  const out = [];
  for (const back of [90, 60, 30, 0]) {
    const date = addDays(m.today, -back);
    if (a.openedOn && date < a.openedOn) continue;
    out.push({ date, value: balanceAt(a, m.transactions, m.snapshots, date) });
  }
  return out;
}

// ---------------- quick payees + rules ----------------

function QuickPayees({ m }: { m: Model }) {
  const [payee, setPayee] = useState('');
  const [amount, setAmount] = useState<Cents | undefined>();
  const [cat, setCat] = useState('');
  return (
    <div className="screen">
      <Header backTo="settings" backLabel="Settings" title="Quick payees" />
      <section className="s-group">
        <div className="card flush">
          {m.quickPayees.length ? m.quickPayees.map((q) => (
            <div key={q.id} className="list-row s-row">
              {q.categoryId && <CatBadge icon={m.catIndex.get(q.categoryId)?.icon} size="sm" />}
              <span className="grow">{q.payee}<div className="s-sub">{m.catIndex.get(q.categoryId ?? '')?.name ?? 'No category'}</div></span>
              <b className="num"><Amount c={-q.amount} currency={accCurrency(m.accIndex.get(q.accountId ?? '') ?? {}, m.currency)} /></b>
              <button type="button" className="icon-btn plain s-del" aria-label={`Delete ${q.payee}`} onClick={() => db.quickPayees.delete(q.id)}><Trash2 /></button>
            </div>
          )) : <div className="s-pad"><Empty title="None yet" text="One tap on Add logs them. Also: open any expense and tap Save as quick payee." /></div>}
        </div>
      </section>
      <div className="card stack">
        <input className="input text" placeholder="Coffee" aria-label="Payee" value={payee} onChange={(e) => setPayee(e.target.value)} />
        <div className="grid2">
          <MoneyInput value={amount} onCommit={setAmount} label="Amount" placeholder="Amount" />
          <select className="select" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">Category</option>
            {m.activeCats.filter((c) => c.group === 'needs' || c.group === 'wants').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <button type="button" className="btn primary block" disabled={!payee.trim() || !amount} onClick={async () => { await repo.saveQuickPayee({ payee: payee.trim(), amount: -Math.abs(amount!), ...(cat ? { categoryId: cat } : {}) }); setPayee(''); setAmount(undefined); }}>
          Add quick payee
        </button>
      </div>
    </div>
  );
}

function Rules({ m }: { m: Model }) {
  return (
    <div className="screen">
      <Header backTo="settings" backLabel="Settings" title="Category rules" />
      <section className="s-group">
        <div className="card flush">
          {m.rules.length ? m.rules.map((r) => (
            <div key={r.id} className="list-row s-row">
              <span className="grow">“{r.contains}”<div className="s-sub">→ {m.catIndex.get(r.categoryId)?.name ?? 'missing category'}</div></span>
              <button type="button" className="icon-btn plain s-del" aria-label="Delete rule" onClick={() => db.rules.delete(r.id)}><Trash2 /></button>
            </div>
          )) : <div className="s-pad"><Empty title="No rules yet" text="Pick a category for a payee once and bdgt remembers it, here and in CSV imports." /></div>}
        </div>
        <div className="s-foot">A payee containing the text gets the category. The longest match wins.</div>
      </section>
    </div>
  );
}

// ---------------- general ----------------

function General({ m }: { m: Model }) {
  const s = m.settings;
  return (
    <div className="screen">
      <Header backTo="settings" backLabel="Settings" title="Money basics" />
      <section className="s-group">
        <div className="card flush">
          <Picker label="Currency" value={s.currency} onChange={(v) => repo.updateSettings({ currency: v })} options={CURRENCIES.map((c) => ({ value: c, label: Money.symbol(c) === c ? c : `${c} ${Money.symbol(c)}` }))} />
          <Picker label="Payday" sub="Budget periods start on this day" value={String(s.monthStartDay)} onChange={(v) => repo.updateSettings({ monthStartDay: Number(v) })} options={Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: ordinal(i + 1) }))} />
          <div className="list-row s-row"><span className="grow">Monthly income<div className="s-sub">Take-home, for budgets and hours of work</div></span><span className="s-num"><MoneyInput value={s.income} label="Monthly income" placeholder="0" onCommit={(v) => repo.updateSettings({ income: v })} /><span className="s-unit">{Money.symbol(m.currency)}</span></span></div>
          <div className="list-row s-row"><span className="grow">Work hours a month</span><span className="s-num"><NumInput value={s.hoursPerMonth} label="Work hours a month" center onCommit={(v) => v && v > 0 && repo.updateSettings({ hoursPerMonth: v })} /><span className="s-unit">h</span></span></div>
          <div className="list-row s-row"><span className="grow">Wishlist cool-off</span><span className="s-num"><NumInput value={s.coolOffHours} label="Cool-off hours" center onCommit={(v) => v && v > 0 && repo.updateSettings({ coolOffHours: Math.round(v) })} /><span className="s-unit">h</span></span></div>
        </div>
        <div className="s-foot">Payday on the 25th makes each period run 25th to 24th. Changing it doesn’t touch any transactions.</div>
      </section>
    </div>
  );
}

function Shortcuts() {
  return (
    <div className="screen">
      <Header backTo="settings" backLabel="Settings" eyebrow="iPhone" title="Log from Apple Pay" />
      <div className="card stack">
        <div className="h3">The clipboard way (recommended)</div>
        <ol className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
          <li>Shortcuts → Automation → <b>Transaction</b> (Wallet), Run Immediately.</li>
          <li>Add <b>Text</b>: <code>Amount;Merchant</code> using the Shortcut Input variables.</li>
          <li>Add <b>Copy to Clipboard</b>, then <b>Show Notification</b> “Open bdgt to log”.</li>
          <li>Open bdgt → Add → tap the paste key. Check the category, Save.</li>
        </ol>
        <div className="small muted">Shortcuts open links in Safari, which has its own storage separate from the home-screen app, so the clipboard is the reliable bridge.</div>
      </div>
      <div className="card stack">
        <div className="h3">Prefill link</div>
        <code className="small" style={{ wordBreak: 'break-all' }}>{location.origin}{location.pathname}#/add?amount=3.20&amp;payee=Starbucks&amp;account=card</code>
        <div className="small muted">Opens Add prefilled for a one-tap confirm. Works when opened inside the app; from Shortcuts it lands in Safari’s separate copy.</div>
      </div>
    </div>
  );
}

function NotFound({ back }: { back: string }) {
  return (
    <div className="screen">
      <Header backTo={back} title="Not found" />
      <Landmark className="muted" />
    </div>
  );
}

// ---------------- currencies ----------------

const CURRENCY_OPTIONS = CURRENCIES.map((c) => ({ value: c, label: `${c} ${Money.symbol(c)}`.trim() }));

/** Currencies in use and the manual rates behind the approximate combined net worth. */
function Currencies({ m }: { m: Model }) {
  const pots = potCurrencies(m.accounts, m.currency);
  const others = pots.filter((c) => c !== m.currency);
  const rates = m.settings.rates ?? {};
  return (
    <div className="screen">
      <Header backTo="settings" backLabel="Settings" title="Currencies" />
      <section className="s-group">
        <div className="card flush">
          <div className="list-row s-row"><span className="grow">Main currency<div className="s-sub">Change it in Payday &amp; income</div></span><span className="num">{m.currency}</span></div>
        </div>
        <div className="s-foot">Give an account another currency (Accounts → the account → Currency) and it becomes its own pot: its own safe to spend, budgets, stats and net worth. Nothing is converted.</div>
      </section>
      {others.length > 0 ? (
        <section className="s-group">
          <div className="eyebrow s-cap">Rates for a rough total</div>
          <div className="card flush">
            {others.map((c) => (
              <div key={c} className="list-row s-row">
                <span className="grow">1 {m.currency} =</span>
                <span className="s-num">
                  <NumInput
                    value={rates[c]}
                    decimal
                    center
                    label={`${c} per ${m.currency}`}
                    placeholder="—"
                    onCommit={(v) => {
                      const next = { ...rates };
                      if (v && v > 0) next[c] = v;
                      else delete next[c];
                      void repo.updateSettings({ rates: next });
                    }}
                  />
                  <span className="s-unit">{c}</span>
                </span>
              </div>
            ))}
          </div>
          <div className="s-foot">Typed by you, never fetched. Used only for the “≈ all currencies” line under net worth.</div>
        </section>
      ) : (
        <div className="card empty">Everything is in {m.currency}.</div>
      )}
    </div>
  );
}
