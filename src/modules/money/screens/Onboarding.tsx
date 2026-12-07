import { ChevronLeft, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { OnboardingInput } from '../db/repo';
import { SEED_CATEGORIES } from '../db/seed';
import { split503020, suggestLimits } from '../domain/budget';
import { CURRENCIES, Money, type Cents } from '../domain/money';
import type { AccountKind, Cadence } from '../domain/types';
import { repo } from '../store';
import { Amount, CatBadge, Chips, MoneyInput, Toggle } from '../ui/kit';
import { useData } from './model';

const STEPS = ['welcome', 'basics', 'accounts', 'income', 'budget', 'bills', 'done'] as const;
type Step = (typeof STEPS)[number];

interface Bill { on: boolean; name: string; amount?: Cents; categoryId?: string; day: number; cadence: Cadence }

const KIND_LABEL: Record<AccountKind, string> = { checking: 'Current', cash: 'Cash', savings: 'Savings', credit: 'Credit card', investment: 'Investment', loan: 'Loan', property: 'Real estate', land: 'Land', vehicle: 'Vehicle', asset: 'Other asset' };

export function Onboarding() {
  const d = useData();
  const [step, setStep] = useState<Step>('welcome');
  const [currency, setCurrency] = useState('EUR');
  const [payday, setPayday] = useState(1);
  const [accounts, setAccounts] = useState<{ name: string; kind: AccountKind; balance?: Cents }[]>([{ name: 'Current', kind: 'checking' }]);
  const [income, setIncome] = useState<Cents | undefined>();
  const [limits, setLimits] = useState<Record<string, Cents>>({});
  const [limitsFor, setLimitsFor] = useState<Cents | undefined>();
  const [bills, setBills] = useState<Bill[]>([
    { on: true, name: 'Rent', categoryId: 'rent', day: 1, cadence: 'monthly' },
    { on: false, name: 'Phone', categoryId: 'phone', day: 15, cadence: 'monthly' },
    { on: false, name: 'Internet', categoryId: 'phone', day: 15, cadence: 'monthly' },
    { on: false, name: 'Spotify', categoryId: 'subscriptions', day: 1, cadence: 'monthly' },
    { on: false, name: 'Netflix', categoryId: 'subscriptions', day: 1, cadence: 'monthly' },
    { on: false, name: 'Gym', categoryId: 'fun', day: 1, cadence: 'monthly' },
  ]);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // "Run setup again" starts from current choices.
  useEffect(() => {
    if (!d || loaded) return;
    setLoaded(true);
    setCurrency(d.settings.currency);
    setPayday(d.settings.monthStartDay);
    if (d.settings.income) setIncome(d.settings.income);
    const lim: Record<string, Cents> = {};
    for (const c of d.categories) if (c.limit) lim[c.id] = c.limit;
    if (Object.keys(lim).length) {
      setLimits(lim);
      setLimitsFor(d.settings.income);
    }
  }, [d, loaded]);

  const shares = useMemo(() => SEED_CATEGORIES.map(([id, , , group, share]) => ({ id, group, share: share ?? 0 })), []);
  // Fresh 50/30/20 suggestion whenever income changes.
  useEffect(() => {
    if (step === 'budget' && income && income !== limitsFor) {
      setLimits(suggestLimits(income, shares));
      setLimitsFor(income);
    }
  }, [step, income, limitsFor, shares]);
  useEffect(() => {
    if (step !== 'bills') return;
    setBills((bs) => bs.map((b) => (b.name === 'Rent' && b.amount === undefined && limits.rent ? { ...b, amount: limits.rent } : b)));
  }, [step, limits.rent]);

  if (!d) return null;
  const hasAccounts = d.accounts.some((a) => !a.archived);
  const idx = STEPS.indexOf(step);
  const next = () => { setStep(STEPS[Math.min(STEPS.length - 1, idx + 1)]!); window.scrollTo(0, 0); };
  const back = () => { setStep(STEPS[Math.max(0, idx - 1)]!); window.scrollTo(0, 0); };
  const cats = d.categories.filter((c) => !c.archived);
  const fmt = (c: Cents) => Money.format(c, currency, { whole: true });

  const finish = async () => {
    setSaving(true);
    const input: OnboardingInput = {
      currency,
      monthStartDay: payday,
      income: income ?? 0,
      accounts: accounts.filter((a) => a.name.trim()).map((a) => ({ name: a.name.trim(), kind: a.kind, balance: Math.abs(a.balance ?? 0) * (a.kind === 'loan' || a.kind === 'credit' ? -1 : 1) })),
      limits,
      bills: bills.filter((b) => b.on && b.amount).map((b) => ({ name: b.name, amount: b.amount!, day: b.day, cadence: b.cadence, ...(b.categoryId ? { categoryId: b.categoryId } : {}) })),
    };
    await repo.completeOnboarding(input);
  };

  const split = income ? split503020(income) : undefined;
  const assigned = Object.entries(limits).reduce((s, [id, v]) => s + (cats.find((c) => c.id === id && c.group !== 'income') ? v : 0), 0);

  return (
    <div className="onb">
      {step !== 'welcome' && (
        <div className="onb-top">
          <button type="button" className="back" onClick={back} style={{ background: 'none', border: 0 }}><ChevronLeft size={20} />Back</button>
          <div className="onb-dots" aria-label={`Step ${idx} of ${STEPS.length - 1}`}>
            {STEPS.slice(1).map((s, i) => <i key={s} className={i < idx ? 'on' : ''} />)}
          </div>
        </div>
      )}

      {step === 'welcome' && (
        <div className="onb-welcome" key="welcome">
          <div className="onb-mark" aria-hidden="true"><i /><i /><i /></div>
          <h1 className="onb-wordmark">money</h1>
          <p className="onb-lede">How much you can spend today. Whether the month is on track. Whether you’re getting richer. Five seconds, on your phone only.</p>
          <div className="onb-actions">
            <button type="button" className="btn primary block" onClick={next}>Set up</button>
            {!hasAccounts && d.transactions.length === 0 && <button type="button" className="btn ghost block" onClick={() => repo.loadDemo()}>Look around with demo data</button>}
          </div>
        </div>
      )}

      {step === 'basics' && (
        <div className="onb-body" key="basics">
          <h1 className="onb-title">Currency and payday</h1>
          <p className="onb-sub">Budgets run from payday to payday, so “days left” means something.</p>
          <div className="card stack">
            <div className="eyebrow">Currency</div>
            <Chips label="Currency" value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: Money.symbol(c) === c ? c : `${c} ${Money.symbol(c)}` }))} />
          </div>
          <div className="card stack">
            <div className="eyebrow">Paid on the</div>
            <Chips label="Payday" value={String(payday)} onChange={(v) => setPayday(Number(v))} options={['1', '10', '15', '20', '25', '28'].map((v) => ({ value: v, label: v }))} />
            <select className="select" aria-label="Other day" value={payday} onChange={(e) => setPayday(Number(e.target.value))}>
              {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>Day {i + 1}{i + 1 > 28 ? ' (or month end)' : ''}</option>)}
            </select>
          </div>
          <div className="onb-actions"><button type="button" className="btn primary block" onClick={next}>Continue</button></div>
        </div>
      )}

      {step === 'accounts' && (
        <div className="onb-body" key="accounts">
          <h1 className="onb-title">Where your money is</h1>
          <p className="onb-sub">{hasAccounts ? 'You already have accounts. Manage them in Settings.' : 'Today’s balances. No bank logins: just the numbers.'}</p>
          {!hasAccounts && (
            <>
              <div className="card flush">
                {accounts.map((a, i) => (
                  <div key={i} className="s-like-row">
                    <div className="grow stack" style={{ gap: 2 }}>
                      <input className="input text" style={{ background: 'transparent', padding: 0, height: 32 }} value={a.name} aria-label="Account name" onChange={(e) => setAccounts(accounts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                      <span className="small muted">{KIND_LABEL[a.kind]}{a.kind === 'loan' || a.kind === 'credit' ? ' · amount owed' : ''}</span>
                    </div>
                    <span className="s-num"><MoneyInput value={a.balance} label={`${a.name} balance`} placeholder="0" onCommit={(v) => setAccounts(accounts.map((x, j) => (j === i ? { ...x, balance: v } : x)))} /></span>
                    {accounts.length > 1 && <button type="button" className="icon-btn plain" aria-label={`Remove ${a.name}`} onClick={() => setAccounts(accounts.filter((_, j) => j !== i))}><Trash2 size={18} /></button>}
                  </div>
                ))}
              </div>
              <div className="s-chips">
                {(['savings', 'credit', 'cash', 'investment', 'loan'] as AccountKind[]).map((k) => (
                  <button key={k} type="button" className="chip chip-btn" onClick={() => setAccounts([...accounts, { name: KIND_LABEL[k], kind: k }])}><Plus size={14} />{KIND_LABEL[k]}</button>
                ))}
              </div>
            </>
          )}
          <div className="onb-actions"><button type="button" className="btn primary block" onClick={next}>Continue</button></div>
        </div>
      )}

      {step === 'income' && (
        <div className="onb-body" key="income">
          <h1 className="onb-title">Monthly take-home</h1>
          <p className="onb-sub">After tax. It sets your starting budget and turns prices into hours of work.</p>
          <div className="big-input">
            <span>{Money.symbol(currency)}</span>
            <MoneyInput value={income} onCommit={setIncome} label="Monthly income" placeholder="0" className="" />
          </div>
          {/* Always present so committing the amount on blur never shifts the buttons under a tap. */}
          <div className="small muted">{split ? `50/30/20 would be ${fmt(split.needs)} needs · ${fmt(split.wants)} wants · ${fmt(split.savings)} savings.` : 'We’ll suggest a 50/30/20 split from it.'}</div>
          <div className="onb-actions">
            <button type="button" className="btn primary block" onClick={next}>Continue</button>
            <button type="button" className="btn ghost block" style={income ? { visibility: 'hidden' } : undefined} onClick={next}>Skip for now</button>
          </div>
        </div>
      )}

      {step === 'budget' && (
        <div className="onb-body" key="budget">
          <h1 className="onb-title">Monthly limits</h1>
          <p className="onb-sub">{income ? `A 50/30/20 starting point. ${fmt(assigned)} of ${fmt(income)} assigned.` : 'Set a limit for the categories you want to watch. Blank = no budget.'}</p>
          {(['needs', 'wants', 'savings'] as const).map((g) => (
            <section key={g} className="s-group">
              <div className="eyebrow s-cap">{g}</div>
              <div className="card flush">
                {cats.filter((c) => c.group === g).map((c) => (
                  <div key={c.id} className="s-like-row">
                    <span className="s-ilabel grow"><CatBadge icon={c.icon} size="sm" />{c.name}</span>
                    <span className="s-num"><MoneyInput value={limits[c.id] || undefined} label={`${c.name} limit`} placeholder="—" onCommit={(v) => setLimits({ ...limits, [c.id]: v ?? 0 })} /></span>
                  </div>
                ))}
              </div>
            </section>
          ))}
          <div className="onb-actions"><button type="button" className="btn primary block" onClick={next}>Continue</button></div>
        </div>
      )}

      {step === 'bills' && (
        <div className="onb-body" key="bills">
          <h1 className="onb-title">Regular bills</h1>
          <p className="onb-sub">They’re set aside before your daily number, and logged on their day.</p>
          <div className="card flush">
            {bills.map((b, i) => {
              const set = (p: Partial<Bill>) => setBills(bills.map((x, j) => (j === i ? { ...x, ...p } : x)));
              return (
                <div key={i} className="s-like-row" style={{ flexWrap: 'wrap' }}>
                  <Toggle checked={b.on} label={b.name} onChange={(v) => set({ on: v })} />
                  <span className="grow">{b.name}</span>
                  {b.on && (
                    <>
                      <span className="s-num"><MoneyInput value={b.amount} label={`${b.name} amount`} placeholder="0" onCommit={(v) => set({ amount: v })} /></span>
                      <select className="select" style={{ width: 86 }} aria-label={`${b.name} day`} value={b.day} onChange={(e) => set({ day: Number(e.target.value) })}>
                        {Array.from({ length: 31 }, (_, k) => <option key={k} value={k + 1}>{k + 1}{k === 0 ? 'st' : k === 1 ? 'nd' : k === 2 ? 'rd' : 'th'}</option>)}
                      </select>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          <AddBill onAdd={(name) => setBills([...bills, { on: true, name, day: 1, cadence: 'monthly', categoryId: 'subscriptions' }])} />
          <div className="onb-actions"><button type="button" className="btn primary block" onClick={next}>Continue</button></div>
        </div>
      )}

      {step === 'done' && (
        <div className="onb-body" key="done">
          <h1 className="onb-title">Ready.</h1>
          <p className="onb-sub">Log as you spend. Add takes three seconds; quick payees take one tap.</p>
          <div className="card flush">
            <div className="kv"><span>Payday</span><b>Day {payday}</b></div>
            {!hasAccounts && <div className="kv"><span>Accounts</span><b className="num"><Amount c={accounts.reduce((s, a) => s + Math.abs(a.balance ?? 0) * (a.kind === 'loan' || a.kind === 'credit' ? -1 : 1), 0)} currency={currency} /></b></div>}
            <div className="kv"><span>Budgeted / month</span><b className="num">{fmt(assigned)}</b></div>
            <div className="kv"><span>Bills</span><b className="num">{bills.filter((b) => b.on && b.amount).length}</b></div>
          </div>
          <div className="small muted">Tip: add bdgt to your Home Screen (Share → Add to Home Screen) so it opens like an app and keeps its data.</div>
          <div className="onb-actions"><button type="button" className="btn primary block" disabled={saving} onClick={finish}>Start</button></div>
        </div>
      )}
    </div>
  );
}

function AddBill({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState('');
  return (
    <div className="row">
      <input className="input text grow" placeholder="Another bill (e.g. iCloud)" aria-label="New bill" value={name} onChange={(e) => setName(e.target.value)} />
      <button type="button" className="btn secondary" disabled={!name.trim()} onClick={() => { onAdd(name.trim()); setName(''); }}>Add</button>
    </div>
  );
}
