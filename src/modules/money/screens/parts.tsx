import { ArrowLeftRight, Repeat } from 'lucide-react';
import { useState } from 'react';
import { fmtRelDay, type ISODate } from '../domain/dates';
import { kindOf } from '../domain/ledger';
import { Money, type Cents } from '../domain/money';
import { canAfford } from '../domain/safe';
import type { Transaction } from '../domain/types';
import { href } from '../router';
import { Amount, CatBadge, Sheet } from '../ui/kit';
import type { Model } from './model';

export function TxRow({ m, t, showDate }: { m: Model; t: Transaction; showDate?: boolean }) {
  const c = t.categoryId ? m.catIndex.get(t.categoryId) : undefined;
  const k = kindOf(t, m.catIndex);
  const acc = m.accIndex.get(t.accountId);
  const other = t.transferId ? m.transactions.find((x) => x.transferId === t.transferId && x.id !== t.id) : undefined;
  const name = t.transferId
    ? t.amount < 0
      ? `To ${m.accIndex.get(other?.accountId ?? '')?.name ?? 'account'}`
      : `From ${m.accIndex.get(other?.accountId ?? '')?.name ?? 'account'}`
    : t.payee || c?.name || 'Uncategorised';
  const sub = [showDate ? fmtRelDay(t.date, m.today) : undefined, t.transferId ? c?.name : t.payee ? c?.name : undefined, m.accounts.length > 1 ? acc?.name : undefined, t.note].filter(Boolean).join(' · ');
  return (
    <a className="tx" href={href(`tx/${t.id}`)}>
      {t.transferId ? (
        <span className="cat-ic" aria-hidden="true">
          <ArrowLeftRight />
        </span>
      ) : (
        <CatBadge icon={c?.icon} />
      )}
      <span className="tx-main">
        <div className="tx-name">
          {name}
          {t.recurringId && <Repeat size={13} className="muted" style={{ marginLeft: 6, verticalAlign: -1 }} aria-label="Recurring" />}
        </div>
        {sub && <div className="tx-sub">{sub}</div>}
      </span>
      <span className={`tx-amt ${k === 'transfer' ? 'xfer' : t.amount > 0 ? 'in' : 'out'}`}>
        <Amount c={t.amount} currency={m.currency} sign={t.amount > 0} />
      </span>
    </a>
  );
}

/** Transactions grouped by day with a daily spend total. */
export function TxList({ m, txs }: { m: Model; txs: Transaction[] }) {
  const days: { date: ISODate; txs: Transaction[] }[] = [];
  for (const t of txs) {
    const last = days.at(-1);
    if (last?.date === t.date) last.txs.push(t);
    else days.push({ date: t.date, txs: [t] });
  }
  return (
    <>
      {days.map((d) => {
        const spent = d.txs.reduce((s, t) => (kindOf(t, m.catIndex) === 'spend' ? s - t.amount : s), 0);
        return (
          <div key={d.date}>
            <div className="tx-day">
              <span>{fmtRelDay(d.date, m.today)}</span>
              {spent > 0 && <span className="num">{Money.format(spent, m.currency)}</span>}
            </div>
            {d.txs.map((t) => (
              <TxRow key={t.id} m={m} t={t} />
            ))}
          </div>
        );
      })}
    </>
  );
}

const VERDICT = {
  easy: { title: 'Easy', line: 'Well inside today’s allowance.' },
  today: { title: 'Fits today', line: 'Uses most of today’s allowance.' },
  stretch: { title: 'Stretch', line: 'You can, but the coming days get tighter.' },
  no: { title: 'Not this period', line: 'It’s more than everything left before payday.' },
} as const;

export function AffordSheet({ m, open, onClose }: { m: Model; open: boolean; onClose: () => void }) {
  const [text, setText] = useState('');
  const parsed = Money.parse(text);
  const price = parsed === undefined ? undefined : Math.abs(parsed);
  const a = price ? canAfford(price, m.safe, m.settings.income, m.settings.hoursPerMonth) : undefined;
  const fmt = (c: Cents) => Money.format(c, m.currency, { whole: true });
  return (
    <Sheet open={open} onClose={onClose} title="Can I afford it?">
      <div className="big-input">
        <span>{Money.symbol(m.currency)}</span>
        <input type="text" inputMode="decimal" autoComplete="off" aria-label="Price" placeholder="0" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      {a && price ? (
        <>
          <div>
            <div className={`verdict${a.verdict === 'no' ? ' warn-text' : ''}`}>{VERDICT[a.verdict].title}</div>
            <div className="muted">{VERDICT[a.verdict].line}</div>
          </div>
          <div className="card flush">
            <div className="kv"><span>Daily budget after</span><b className="num">{fmt(a.newPerDay)} <span className="muted small">vs {fmt(m.safe.perDay)}</span></b></div>
            <div className="kv"><span>Days of allowance</span><b className="num">{Number.isFinite(a.days) ? a.days.toFixed(1) : '—'}</b></div>
            {a.hours !== undefined && <div className="kv"><span>Hours of work</span><b className="num">{a.hours < 1 ? `${Math.round(a.hours * 60)} min` : `${a.hours.toFixed(1)} h`}</b></div>}
            <div className="kv"><span>Left until payday after</span><b className={`num${a.poolAfter < 0 ? ' warn-text' : ''}`}>{fmt(a.poolAfter)}</b></div>
          </div>
          {a.verdict !== 'easy' && (
            <a className="btn secondary block" href={href(`wishlist?name=&amount=${Money.toInput(price)}`)} onClick={onClose}>
              Sleep on it: add to wishlist
            </a>
          )}
        </>
      ) : (
        <div className="muted small">Type a price to see what it does to the rest of the period.</div>
      )}
    </Sheet>
  );
}
