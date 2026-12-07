import { CalendarDays, ChevronUp, ClipboardPaste, Delete, Ellipsis, Landmark, Wallet } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { addDays, fmtRelDay, type ISODate } from '../domain/dates';
import { centsToKeypad, guessCategory, type Key, keypadCents, orderCategories, parseClip, parseQuery, payeeSuggestions, type Prefill, pressKey, recentCategories, transferCategory } from '../domain/entry';
import { normPayee } from '../domain/ledger';
import { accCurrency } from '../domain/pots';
import { Money } from '../domain/money';
import type { QuickPayee, Transaction } from '../domain/types';
import { stripQuery } from '../../../core/router';
import { go, href } from '../router';
import { repo } from '../store';
import { Header, Segmented } from '../ui/kit';
import { CatIcon } from '../ui/icons';
import { toast } from '../ui/toast';
import type { Model } from './model';

type Mode = 'expense' | 'income' | 'transfer';

/** Saves, then offers Undo. Shared by the keypad and one-tap quick payees. */
async function saveWithUndo(label: string, write: () => Promise<Transaction | Transaction[]>) {
  const r = await write();
  const txs = Array.isArray(r) ? r : [r];
  toast(label, {
    label: 'Undo',
    run: () => void repo.deleteTransaction(txs[0]!.id).then(() => toast('Removed')),
  });
}

function hashQuery(): string {
  const h = window.location.hash;
  const i = h.indexOf('?');
  return i >= 0 ? h.slice(i + 1) : '';
}

export function Add({ m, onDone }: { m: Model; onDone?: () => void }) {
  const done = () => (onDone ? onDone() : go(''));
  const defAcc = m.settings.defaultAccountId && m.accIndex.get(m.settings.defaultAccountId)?.archived === false ? m.settings.defaultAccountId : m.moneyAccounts[0]?.id;
  const [mode, setMode] = useState<Mode>('expense');
  const [text, setText] = useState('');
  const [catId, setCatId] = useState<string | undefined>();
  const [catTouched, setCatTouched] = useState(false);
  const [payee, setPayee] = useState('');
  const [payeeFocus, setPayeeFocus] = useState(false);
  const [acc, setAcc] = useState(defAcc ?? '');
  const [toAcc, setToAcc] = useState(m.activeAccounts.find((a) => a.id !== defAcc && accCurrency(a, m.currency) === accCurrency(m.accIndex.get(defAcc ?? '') ?? {}, m.currency))?.id ?? '');
  // Amounts are in the chosen account's currency (each currency is its own pot).
  const cur = accCurrency(m.accIndex.get(acc) ?? {}, m.currency);
  const curOf = (accountId?: string) => accCurrency(m.accIndex.get(accountId ?? '') ?? {}, m.currency);
  // A transfer only moves money within one currency: keep the destination in the source's pot.
  useEffect(() => {
    if (toAcc && curOf(toAcc) !== cur) setToAcc(m.activeAccounts.find((a) => a.id !== acc && curOf(a.id) === cur)?.id ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acc]);
  const [date, setDate] = useState<ISODate>(m.today);
  const [allCats, setAllCats] = useState(false);
  const [bump, setBump] = useState(0);
  const saving = useRef(false);

  const apply = (p: Prefill) => {
    if (p.amount) setText(centsToKeypad(p.amount));
    if (p.income) setMode('income');
    if (p.payee) setPayee(p.payee);
    const a = p.account && m.moneyAccounts.find((x) => x.id === p.account || x.name.toLowerCase().includes(p.account!.toLowerCase()));
    if (a) setAcc(a.id);
    const c = p.category && m.activeCats.find((x) => x.id === p.category || x.name.toLowerCase() === p.category!.toLowerCase());
    if (c) {
      setCatId(c.id);
      setCatTouched(true);
    }
  };

  // Deep link: #/add?amount=3.20&payee=Starbucks&account=card — prefill and wait for one tap.
  useEffect(() => {
    const q = hashQuery();
    if (!q) return;
    stripQuery();
    apply(parseQuery(q));
  }, []);

  const recent = useMemo(() => recentCategories(m.transactions), [m.transactions]);
  const groups = mode === 'income' ? ['income'] : ['needs', 'wants'];
  const cats = orderCategories(m.activeCats.filter((c) => groups.includes(c.group)), recent);
  // Collapsed: 7 categories + a "More" tile (the picked one always stays visible).
  const fold = cats.length > 8 && !allCats;
  const shown = fold ? cats.slice(0, 7) : cats;
  if (catId && fold && !shown.some((c) => c.id === catId)) {
    const picked = cats.find((c) => c.id === catId);
    if (picked) shown.splice(6, 1, picked);
  }

  // Payee → category guess (history, then rules) until the user picks one.
  const hints = useMemo(() => (payee.trim() && payeeFocus ? payeeSuggestions(m.transactions, payee, 4).filter((h) => normPayee(h.payee) !== normPayee(payee) || h.payee !== payee) : []), [m.transactions, payee, payeeFocus]);
  useEffect(() => {
    if (catTouched || mode === 'transfer' || !payee.trim()) return;
    const guess = guessCategory(payee, m.transactions, m.rules);
    const g = guess ? m.catIndex.get(guess) : undefined;
    if (g && !g.archived && (mode === 'income' ? g.group === 'income' : g.group === 'needs' || g.group === 'wants')) setCatId(g.id);
  }, [payee, catTouched, mode, m.transactions, m.rules, m.catIndex]);

  const cents = keypadCents(text);
  const canSave = cents > 0 && !!acc && (mode !== 'transfer' || (!!toAcc && toAcc !== acc));

  const press = (k: Key) => {
    setText((t) => pressKey(t, k));
    setBump((b) => b + 1);
  };

  const paste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      const p = parseClip(clip);
      if (!p) return toast('No amount on the clipboard');
      apply(p);
      toast(`Pasted ${Money.format(p.amount ?? 0, cur)}${p.payee ? ` · ${p.payee}` : ''}`);
    } catch {
      toast('Clipboard not available');
    }
  };

  const save = async () => {
    if (!canSave || saving.current) return;
    saving.current = true;
    try {
      if (mode === 'transfer') {
        const dest = m.accIndex.get(toAcc);
        const cat = transferCategory(dest?.kind, m.categories);
        await saveWithUndo(`Moved ${Money.format(cents, cur)} to ${dest?.name ?? 'account'}`, () => repo.addTransfer(acc, toAcc, cents, date, cat ? { categoryId: cat } : {}));
      } else {
        const amount = mode === 'expense' ? -cents : cents;
        const label = `${mode === 'expense' ? 'Spent' : 'Received'} ${Money.format(cents, cur)}${payee.trim() ? ` · ${payee.trim()}` : ''}`;
        await saveWithUndo(label, () => repo.addTransaction({ date, amount, accountId: acc, payee: payee.trim(), ...(catId ? { categoryId: catId } : {}) }));
        if (catId && payee.trim() && catTouched) void repo.rememberRule(payee.trim(), catId);
      }
      done();
    } finally {
      saving.current = false;
    }
  };

  const quick = async (q: QuickPayee) => {
    const accountId = q.accountId && m.accIndex.get(q.accountId) ? q.accountId : acc;
    await saveWithUndo(`${q.payee} · ${Money.format(-q.amount, curOf(accountId))}`, () =>
      repo.addTransaction({ date: m.today, amount: q.amount, accountId, payee: q.payee, ...(q.categoryId ? { categoryId: q.categoryId } : {}) }),
    );
    done();
  };

  if (!m.moneyAccounts.length) {
    return (
      <div className={onDone ? "stack" : "screen"}>
        {!onDone && <Header title="Add" />}
        <div className="card empty">
          <div className="h3">Add an account first</div>
          <a className="btn primary" style={{ marginTop: 12 }} href={href('settings/accounts/new')}>New account</a>
        </div>
      </div>
    );
  }

  const dateLabel = fmtRelDay(date, m.today);
  return (
    <div className={onDone ? "stack add-embed" : "screen add-screen"}>
      <Segmented
        label="Type"
        value={mode}
        onChange={(v) => {
          setMode(v);
          if (!catTouched) setCatId(undefined);
        }}
        options={[
          { value: 'expense', label: 'Expense' },
          { value: 'income', label: 'Income' },
          { value: 'transfer', label: 'Transfer' },
        ]}
      />

      <div className="add-amount">
        <div className="grow">
          <div className="eyebrow">{mode === 'expense' ? 'Spent' : mode === 'income' ? 'Received' : 'Moved'}</div>
          <div key={bump} className={`add-num num${text ? ' bump' : ' empty'}`} aria-live="polite">
            <span className="amt-sym">{Money.symbol(cur)}</span>
            {text || '0'}
          </div>
        </div>
      </div>

      {mode === 'expense' && m.quickPayees.length > 0 && (
        <div className="hscroll" role="group" aria-label="Quick add">
          {m.quickPayees.map((q) => (
            <button key={q.id} type="button" className="qp" onClick={() => quick(q)}>
              <b>{q.payee}</b>
              <span className="num">{Money.format(-q.amount, curOf(q.accountId ?? acc))}</span>
            </button>
          ))}
        </div>
      )}

      {mode !== 'transfer' ? (
        <div className="stack" style={{ gap: 8 }}>
          <div className="cat-grid" role="group" aria-label="Category">
            {shown.map((c) => (
              <button
                key={c.id}
                type="button"
                className="cat-pick"
                aria-pressed={catId === c.id}
                onClick={() => {
                  setCatId(catId === c.id ? undefined : c.id);
                  setCatTouched(true);
                }}
              >
                <CatIcon name={c.icon} />
                <span>{c.name}</span>
              </button>
            ))}
            {cats.length > 8 && (
              <button type="button" className="cat-pick more" onClick={() => setAllCats(!allCats)}>
                {allCats ? <ChevronUp /> : <Ellipsis />}
                <span>{allCats ? 'Fewer' : `${cats.length - 7} more`}</span>
              </button>
            )}
          </div>
        </div>
      ) : null}

      <div className="stack" style={{ gap: 8 }}>
        {mode !== 'transfer' && (
          <>
            <input
              className="input text"
              type="text"
              placeholder={mode === 'income' ? 'From (optional)' : 'Payee (optional)'}
              aria-label="Payee"
              value={payee}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="done"
              onChange={(e) => setPayee(e.target.value)}
              onFocus={() => setPayeeFocus(true)}
              onBlur={() => setTimeout(() => setPayeeFocus(false), 150)}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
            {hints.length > 0 && (
              <div className="suggest">
                {hints.map((h) => (
                  <button
                    key={h.payee}
                    type="button"
                    className="chip"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setPayee(h.payee);
                      if (!text && h.lastAmount) setText(centsToKeypad(h.lastAmount));
                      if (!catTouched && h.categoryId) setCatId(h.categoryId);
                      setPayeeFocus(false);
                    }}
                  >
                    {h.payee} <span className="muted num">{Money.format(Math.abs(h.lastAmount), cur)}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        <div className="meta-row">
          <label className="pick">
            <Wallet />
            <span>{mode === 'transfer' ? `From ${m.accIndex.get(acc)?.name ?? ''}` : m.accIndex.get(acc)?.name}</span>
            <select aria-label={mode === 'transfer' ? 'From account' : 'Account'} value={acc} onChange={(e) => setAcc(e.target.value)}>
              {m.moneyAccounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </label>
          {mode === 'transfer' ? (
            <label className="pick">
              <Landmark />
              <span>To {m.accIndex.get(toAcc)?.name ?? '…'}</span>
              <select aria-label="To account" value={toAcc} onChange={(e) => setToAcc(e.target.value)}>
                <option value="">Pick account</option>
                {m.activeAccounts.filter((a) => a.id !== acc && curOf(a.id) === cur).map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </label>
          ) : (
            <label className="pick">
              <CalendarDays />
              <span>{dateLabel}</span>
              <input type="date" aria-label="Date" value={date} max={addDays(m.today, 366)} onChange={(e) => e.target.value && setDate(e.target.value)} />
            </label>
          )}
        </div>
        {mode === 'transfer' && (
          <label className="pick">
            <CalendarDays />
            <span>{dateLabel}</span>
            <input type="date" aria-label="Date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </label>
        )}
      </div>

      <div className="keypad" role="group" aria-label="Keypad">
        {(['1', '2', '3'] as const).map((k) => <KeyBtn key={k} k={k} press={press} />)}
        <button type="button" className="key fn" aria-label="Paste from clipboard" onClick={paste}>
          <ClipboardPaste />
        </button>
        {(['4', '5', '6'] as const).map((k) => <KeyBtn key={k} k={k} press={press} />)}
        <button type="button" className="key save" style={{ gridRow: 'span 3' }} disabled={!canSave} onClick={save}>
          Save
        </button>
        {(['7', '8', '9', '.', '0'] as const).map((k) => <KeyBtn key={k} k={k} press={press} />)}
        <button type="button" className="key fn" aria-label="Delete" onClick={() => press('back')} onContextMenu={(e) => { e.preventDefault(); press('clear'); }}>
          <Delete />
        </button>
      </div>
    </div>
  );
}

function KeyBtn({ k, press }: { k: Key; press: (k: Key) => void }) {
  return (
    <button type="button" className="key" onClick={() => press(k)}>
      {k === '.' ? '.' : k}
    </button>
  );
}
