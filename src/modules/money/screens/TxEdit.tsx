import { accCurrency } from '../domain/pots';
import { ChevronDown, Star, Trash2 } from 'lucide-react';
import { Money } from '../domain/money';
import type { Transaction } from '../domain/types';
import { go } from '../router';
import { repo } from '../store';
import { Card, Empty, Header, MoneyInput, Segmented, TextInput } from '../ui/kit';
import { toast } from '../ui/toast';
import type { Model } from './model';

export function TxEdit({ m, id }: { m: Model; id: string }) {
  const t = m.transactions.find((x) => x.id === id);
  if (!t) {
    return (
      <div className="screen">
        <Header backTo="" backLabel="Today" title="Transaction" />
        <Card>
          <Empty title="Not found" text="It may have been deleted." />
        </Card>
      </div>
    );
  }
  const upd = (patch: Partial<Transaction>) => repo.updateTransaction(t.id, patch);
  const isXfer = !!t.transferId;
  const other = isXfer ? m.transactions.find((x) => x.transferId === t.transferId && x.id !== t.id) : undefined;
  const sign = t.amount < 0 ? -1 : 1;
  const cats = m.categories.filter((c) => !c.archived || c.id === t.categoryId).filter((c) => (isXfer ? c.group === 'savings' : sign < 0 ? c.group !== 'income' : true));

  return (
    <div className="screen">
      <Header backTo="history" backLabel="History" eyebrow={isXfer ? 'Transfer' : sign < 0 ? 'Expense' : 'Income'} title={t.payee || (isXfer ? `${m.accIndex.get(t.amount < 0 ? t.accountId : (other?.accountId ?? ''))?.name ?? ''} → ${m.accIndex.get(t.amount < 0 ? (other?.accountId ?? '') : t.accountId)?.name ?? ''}` : m.catIndex.get(t.categoryId ?? '')?.name ?? 'Transaction')} />
      <section className="s-group">
        <div className="card flush">
          {!isXfer && (
            <div className="list-row s-row">
              <span className="grow">Type</span>
              <Segmented label="Type" value={sign < 0 ? 'out' : 'in'} onChange={(v) => upd({ amount: Math.abs(t.amount) * (v === 'out' ? -1 : 1) })} options={[{ value: 'out', label: 'Expense' }, { value: 'in', label: 'Income' }]} />
            </div>
          )}
          <div className="list-row s-row">
            <span className="grow">Amount</span>
            <span className="s-num">
              <MoneyInput value={Math.abs(t.amount)} label="Amount" onCommit={(v) => v && upd({ amount: v * sign })} />
              <span className="s-unit">{Money.symbol(accCurrency(m.accIndex.get(t.accountId) ?? {}, m.currency))}</span>
            </span>
          </div>
          {!isXfer && (
            <div className="list-row s-row">
              <span className="grow">Payee</span>
              <span className="s-text">
                <TextInput value={t.payee ?? ''} label="Payee" placeholder="None" onCommit={(v) => upd({ payee: v })} />
              </span>
            </div>
          )}
          <Picker label="Category" value={t.categoryId ?? ''} onChange={(v) => {
            void upd({ categoryId: v || undefined });
            if (v && t.payee && !isXfer) void repo.rememberRule(t.payee, v);
          }} options={[{ value: '', label: isXfer ? 'None (plain transfer)' : 'Uncategorised' }, ...cats.map((c) => ({ value: c.id, label: c.name }))]} />
          <Picker label={isXfer ? (t.amount < 0 ? 'From' : 'To') : 'Account'} value={t.accountId} onChange={(v) => upd({ accountId: v })} options={m.accounts.filter((a) => !a.archived || a.id === t.accountId).map((a) => ({ value: a.id, label: a.name }))} />
          <div className="list-row s-row">
            <span className="grow">Date</span>
            <input className="input s-date" type="date" aria-label="Date" value={t.date} onChange={(e) => e.target.value && upd({ date: e.target.value })} />
          </div>
          <div className="list-row s-row">
            <span className="grow">Note</span>
            <span className="s-text">
              <TextInput value={t.note ?? ''} label="Note" placeholder="None" onCommit={(v) => upd({ note: v })} />
            </span>
          </div>
        </div>
        {t.recurringId && <div className="s-foot">Posted by a recurring bill. Editing this changes only this payment.</div>}
        {t.importHash && <div className="s-foot">Imported from CSV.</div>}
      </section>

      <section className="s-group">
        <div className="card flush">
          {!isXfer && t.amount < 0 && (
            <button type="button" className="list-row s-action" onClick={() => repo.saveQuickPayee({ payee: t.payee || m.catIndex.get(t.categoryId ?? '')?.name || 'Quick', amount: t.amount, accountId: t.accountId, ...(t.categoryId ? { categoryId: t.categoryId } : {}) }).then(() => toast('Saved as a quick payee'))}>
              <Star size={20} /> <span className="grow">Save as quick payee</span>
            </button>
          )}
          <button
            type="button"
            className="list-row s-action danger-text"
            onClick={async () => {
              const removed = await repo.deleteTransaction(t.id);
              toast(isXfer ? 'Transfer deleted' : 'Deleted', { label: 'Undo', run: () => void repo.restore(removed) });
              history.length > 1 ? history.back() : go('');
            }}
          >
            <Trash2 size={20} /> <span className="grow">Delete{isXfer ? ' transfer (both sides)' : ''}</span>
          </button>
        </div>
      </section>
    </div>
  );
}

export function Picker(props: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; sub?: string }) {
  const cur = props.options.find((o) => o.value === props.value);
  return (
    <div className="list-row s-row">
      <span className="grow">
        {props.label}
        {props.sub && <div className="s-sub">{props.sub}</div>}
      </span>
      <label className="s-picker">
        <span className="s-picker-v">{cur?.label ?? '—'}</span>
        <ChevronDown className="s-picker-i" />
        <select aria-label={props.label} value={props.value} onChange={(e) => props.onChange(e.target.value)}>
          {props.options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
