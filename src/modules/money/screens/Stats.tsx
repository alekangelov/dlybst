import { Award, Flame, PiggyBank, Repeat, Target, TrendingUp } from 'lucide-react';
import { useMemo } from 'react';
import { DOW_SHORT, fmtDay, monthShort, periodLabel, shiftPeriod, toISO } from '../domain/dates';
import { detectRecurring } from '../domain/detect';
import { heatGrid } from '../domain/habits';
import { Heatmap as HeatGrid } from '../../../ui/Heatmap';
import { netWorthBreakdown, WORTH_LABEL } from '../domain/ledger';
import { approxTotal } from '../domain/pots';
import { history, movers, netWorthSeries, spendByWeekday, subscriptions, summarize } from '../domain/insights';
import { inRange, spendByCategory } from '../domain/ledger';
import type { Milestone, MilestoneGroup } from '../domain/milestones';
import { Money } from '../domain/money';
import { monthlyCost } from '../domain/recurring';
import { go, href } from '../router';
import { repo } from '../store';
import { BarChart, LineChart, PairBars } from '../ui/charts';
import { Amount, Card, CatBadge, Empty, Header, PaceBar, Segmented, Stat } from '../ui/kit';
import { toast } from '../ui/toast';
import type { Gamify } from './gamify';
import type { Model } from './model';

type Tab = 'overview' | 'categories' | 'recurring' | 'trophies';

type Pots = { currency: string; m: Model }[];

export function Stats({ m, g, path, pots = [] }: { m: Model; g: Gamify; path: string[]; pots?: Pots }) {
  const tab = (['categories', 'recurring', 'trophies'].includes(path[0] ?? '') ? path[0] : 'overview') as Tab;
  return (
    <div className="screen">
      <Header eyebrow={periodLabel(m.period)} title="Stats" />
      <Segmented
        label="Section"
        value={tab}
        onChange={(v) => location.replace(href(`stats${v === 'overview' ? '' : `/${v}`}`))}
        options={[
          { value: 'overview', label: 'Overview' },
          { value: 'categories', label: 'Categories' },
          { value: 'recurring', label: 'Recurring' },
          { value: 'trophies', label: 'Trophies' },
        ]}
      />
      {tab === 'overview' && <Overview m={m} pots={pots} />}
      {tab === 'categories' && <Categories m={m} />}
      {tab === 'recurring' && <RecurringTab m={m} />}
      {tab === 'trophies' && <Trophies g={g} />}
    </div>
  );
}

const fmtC = (m: Model) => (v: number) => Money.format(v, m.currency, { whole: 'always', compact: true });
/** Axis labels: no symbol, they must fit in 36px. */
const fmtAxis = (m: Model) => (v: number) => Money.format(v, m.currency, { whole: 'always', compact: true, bare: true });

function Overview({ m, pots }: { m: Model; pots: Pots }) {
  const hist = useMemo(() => history(m.transactions, m.catIndex, m.period, m.startDay, 6), [m.transactions, m.catIndex, m.period, m.startDay]);
  const last = hist.at(-2);
  const prev = hist.at(-3);
  const cur = hist.at(-1)!;
  const nw = useMemo(() => netWorthSeries(m.activeAccounts, m.transactions, m.snapshots, m.today, 12), [m]);
  const week = useMemo(() => spendByWeekday(m.transactions, m.catIndex, m.today, 12), [m.transactions, m.catIndex, m.today]);
  const fmt = fmtC(m);
  const nwNow = m.netWorth;
  const nwStart = nw[0];

  return (
    <>
      {last && (last.income > 0 || last.spend > 0) && (
        <Card>
          <div className="card-title">
            <div className="eyebrow">Review · {periodLabel(last.period)}</div>
            {last.rate !== undefined && <span className={`chip${last.rate < 0 ? ' warn' : ' solid'}`}>{Math.round(last.rate * 100)}% saved</span>}
          </div>
          <div className="grid3">
            <Stat v={<Amount c={last.income} currency={m.currency} whole="auto" />} k="In" />
            <Stat v={<Amount c={last.spend} currency={m.currency} whole="auto" />} k="Spent" />
            <Stat v={<Amount c={last.income - last.spend} currency={m.currency} whole="auto" />} k="Kept" />
          </div>
          {prev && prev.spend > 0 && (
            <div className="small muted" style={{ marginTop: 12 }}>
              {last.spend <= prev.spend
                ? `Spent ${Money.format(prev.spend - last.spend, m.currency, { whole: 'always' })} less than the period before.`
                : `Spent ${Money.format(last.spend - prev.spend, m.currency, { whole: 'always' })} more than the period before.`}
            </div>
          )}
        </Card>
      )}

      <Card>
        <div className="card-title">
          <div className="eyebrow">In vs out</div>
          <div className="legend">
            <span><i style={{ background: 'var(--surface3)' }} />Income</span>
            <span><i style={{ background: 'var(--accent)' }} />Spending</span>
          </div>
        </div>
        <PairBars a={hist.map((h) => h.income)} b={hist.map((h) => h.spend)} labels={hist.map((h) => monthShort(h.period.end))} label="Income versus spending per period" format={fmtAxis(m)} />
        <div className="grid3" style={{ marginTop: 12 }}>
          <Stat v={<Amount c={cur.spend} currency={m.currency} whole="auto" />} k="Spent now" />
          <Stat v={cur.rate !== undefined ? `${Math.round(cur.rate * 100)}%` : '—'} k="Saving rate" />
          <Stat v={<Amount c={cur.saved} currency={m.currency} whole="auto" />} k="Put away" />
        </div>
      </Card>

      <Card>
        <div className="card-title">
          <div className="eyebrow">Net worth</div>
          {nwStart && nw.length > 1 && <span className="small muted num">{Money.format(nwNow.net - nwStart.net, m.currency, { whole: 'always', sign: true })} in {nw.length - 1} mo</span>}
        </div>
        <div className="safe-num" style={{ fontSize: 36, marginBottom: 10 }}>
          <Amount c={nwNow.net} currency={m.currency} whole="always" count />
        </div>
        {nw.length > 1 && <LineChart line={nw.map((p, i) => ({ x: i, y: p.net / 100 }))} label="Net worth by month" format={(v) => fmtAxis(m)(v * 100)} leftLabel={monthShort(nw[0]!.date)} rightLabel="Now" />}
        <div className="grid2" style={{ marginTop: 10 }}>
          <Stat v={<Amount c={nwNow.assets} currency={m.currency} whole="auto" />} k="Assets" />
          <Stat v={<Amount c={-nwNow.debts} currency={m.currency} whole="auto" />} k="Debts" />
        </div>
        <WorthBreakdown m={m} />
        {pots.length > 1 && <ApproxTotal pots={pots} />}
        <a className="btn ghost sm" style={{ marginTop: 6, paddingLeft: 0 }} href={href('settings/accounts')}>Accounts and balances</a>
      </Card>

      <Card>
        <div className="card-title">
          <div className="eyebrow">Savings rate</div>
          <span className="small muted">Target 20%+</span>
        </div>
        <BarChart
          values={hist.map((h) => Math.max(0, (h.rate ?? 0) * 100))}
          labels={hist.map((h) => monthShort(h.period.end))}
          target={20}
          annotations={hist.map((h) => (h.rate !== undefined ? `${Math.round(h.rate * 100)}%` : ''))}
          label="Savings rate per period"
        />
      </Card>

      <Card>
        <div className="card-title">
          <div className="eyebrow">Spend by weekday</div>
          <span className="small muted">12-week average</span>
        </div>
        <BarChart values={week} highlight={week.indexOf(Math.max(...week))} labels={DOW_SHORT.map((d) => d[0]!)} label="Average spend by weekday" annotations={week.map((v) => (v ? fmt(v) : ''))} />
        {week.some((v) => v > 0) && (
          <div className="small muted" style={{ marginTop: 8 }}>
            {DOW_SHORT[week.indexOf(Math.max(...week))]}s cost the most.
          </div>
        )}
      </Card>

      <Heatmap m={m} />
    </>
  );
}

export function Heatmap({ m }: { m: Model }) {
  const grid = useMemo(() => heatGrid(m.facts, m.today, 17), [m.facts, m.today]);
  const zero = grid.flat().filter((d) => !d.future && d.date >= m.facts.since && d.level === 0).length;
  const cells = grid.map((w) => w.map((d) => ({ date: d.date, level: d.level, mark: d.noSpend, title: `${fmtDay(d.date)}${d.noSpend ? ' · no spend' : ''}` })));
  return (
    <Card>
      <div className="card-title">
        <div className="eyebrow">Daily spend</div>
      </div>
      <HeatGrid cells={cells} today={m.today} hotTop legend={['Less', '2×+']} label="Calendar heatmap of daily flexible spending versus the daily budget" />
      <div className="small muted" style={{ marginTop: 10 }}>
        Shades are relative to your daily budget. Outlined squares are no-spend check-ins. {zero} zero-spend days.
      </div>
    </Card>
  );
}

function Categories({ m }: { m: Model }) {
  const p = m.period;
  const prev = shiftPeriod(p, -1, m.startDay);
  const by = spendByCategory(inRange(m.transactions, p.start, p.end), m.catIndex);
  const byPrev = spendByCategory(inRange(m.transactions, prev.start, prev.end), m.catIndex);
  const rows = [...by.entries()].filter(([id, v]) => v > 0 && m.catIndex.get(id)?.group !== 'savings').sort((a, b) => b[1] - a[1]);
  const max = rows[0]?.[1] ?? 1;
  const total = rows.reduce((s, [, v]) => s + v, 0);
  const mv = movers(m.transactions, m.catIndex, p, m.today, m.startDay, 3);
  const cur = summarize(m.transactions, m.catIndex, p);
  const fmt = (c: number) => Money.format(c, m.currency, { whole: true });

  return (
    <>
      <Card>
        <div className="card-title">
          <div className="eyebrow">Where it went</div>
          <span className="small muted num">{fmt(cur.spend)} total</span>
        </div>
        {rows.length ? (
          <div className="hbars">
            {rows.map(([id, v], i) => {
              const c = m.catIndex.get(id);
              const before = byPrev.get(id) ?? 0;
              return (
                <a key={id || 'none'} className={`hbar${i === 0 ? ' top' : ''}`} href={id ? href(`budget/${id}`) : undefined}>
                  <CatBadge icon={c?.icon} size="sm" />
                  <div>
                    <div className="hbar-name">
                      <span>{c?.name ?? 'Uncategorised'}</span>
                      <span className="muted num">{Math.round((v / total) * 100)}%</span>
                    </div>
                    <PaceBar value={v / max} label={`${c?.name ?? 'Uncategorised'} share`} delay={i * 30} />
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="num" style={{ fontWeight: 600, fontSize: 14 }}>{fmt(v)}</div>
                    {before > 0 && <div className={`delta${v > before ? ' up' : ''}`}>{v > before ? '▲' : '▼'} {fmt(Math.abs(v - before))}</div>}
                  </div>
                </a>
              );
            })}
          </div>
        ) : (
          <Empty title="No spending yet this period" />
        )}
      </Card>

      {mv.length > 0 && (
        <Card>
          <div className="eyebrow" style={{ marginBottom: 10 }}>Biggest movers vs last period</div>
          <div className="mono-list">
            {mv.map((x) => {
              const c = m.catIndex.get(x.categoryId);
              return (
                <div key={x.categoryId} className="kv">
                  <span className="row" style={{ gap: 8 }}><CatBadge icon={c?.icon} size="sm" />{c?.name ?? 'Uncategorised'}</span>
                  <b className={`num${x.delta > 0 ? ' warn-text' : ''}`}>{Money.format(x.delta, m.currency, { whole: true, sign: true })}</b>
                </div>
              );
            })}
          </div>
          <div className="tiny muted" style={{ marginTop: 6 }}>Same number of days into each period.</div>
        </Card>
      )}
    </>
  );
}

function RecurringTab({ m }: { m: Model }) {
  const subs = subscriptions(m.recurring);
  const income = m.recurring.filter((r) => r.active && r.amount > 0);
  const sugg = detectRecurring(m.transactions, m.recurring, m.today, m.settings.dismissed);
  return (
    <>
      <Card>
        <div className="grid2">
          <Stat v={<Amount c={subs.monthly} currency={m.currency} whole="auto" />} k="Per month" />
          <Stat v={<Amount c={subs.yearly} currency={m.currency} whole="auto" />} k="Per year" />
        </div>
        {m.settings.income ? <div className="small muted" style={{ marginTop: 10 }}>{Math.round((subs.monthly / m.settings.income) * 100)}% of your monthly income is committed before you spend a cent.</div> : null}
      </Card>

      <section className="s-group">
        <div className="eyebrow s-cap">Bills and subscriptions</div>
        <div className="card flush">
          {subs.items.length ? subs.items.map((r) => {
            const c = r.categoryId ? m.catIndex.get(r.categoryId) : undefined;
            return (
              <a key={r.id} className="list-row" href={href(`settings/recurring/${r.id}`)}>
                <CatBadge icon={c?.icon} />
                <span className="grow">
                  <div className="tx-name">{r.name}</div>
                  <div className="tx-sub">{r.cadence} · next {fmtDay(r.nextDate)}{r.autoPost ? ' · auto' : ''}</div>
                </span>
                <span className="num" style={{ textAlign: 'right' }}>
                  <b><Amount c={-r.amount} currency={m.currency} /></b>
                  {r.cadence !== 'monthly' && <div className="tiny muted">{Money.format(monthlyCost(r), m.currency)}/mo</div>}
                </span>
              </a>
            );
          }) : <Empty title="No bills yet" />}
          <a className="list-row s-add" href={href('settings/recurring/new')}><Repeat size={20} /> New recurring</a>
        </div>
      </section>

      {sugg.length > 0 && (
        <section className="s-group">
          <div className="eyebrow s-cap">Detected in your history</div>
          <div className="card flush">
            {sugg.map((s) => (
              <div key={s.key} className="list-row" style={{ cursor: 'default' }}>
                <span className="grow">
                  <div className="tx-name">{s.payee}</div>
                  <div className="tx-sub">{s.count}× {s.cadence} · <Amount c={-s.amount} currency={m.currency} /></div>
                </span>
                <button type="button" className="btn secondary sm" onClick={() => repo.acceptSuggestion(s).then(() => toast(`Tracking ${s.payee}`))}>Track</button>
                <button type="button" className="btn ghost sm" onClick={() => repo.dismissSuggestion(s.key)}>Ignore</button>
              </div>
            ))}
          </div>
          <div className="s-foot">Same payee, similar amount, steady rhythm. Tracking it makes it count as a bill in safe-to-spend.</div>
        </section>
      )}

      {income.length > 0 && (
        <section className="s-group">
          <div className="eyebrow s-cap">Income</div>
          <div className="card flush">
            {income.map((r) => (
              <a key={r.id} className="list-row" href={href(`settings/recurring/${r.id}`)}>
                <span className="grow">
                  <div className="tx-name">{r.name}</div>
                  <div className="tx-sub">next {fmtDay(r.nextDate)}</div>
                </span>
                <b className="num"><Amount c={r.amount} currency={m.currency} sign /></b>
              </a>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

const GROUP_ICON: Record<MilestoneGroup, typeof Award> = { savings: PiggyBank, worth: TrendingUp, habits: Flame, discipline: Target };

function Trophies({ g }: { g: Gamify }) {
  const weeks = [...g.history.slice(-11), g.week];
  const unlocked = g.milestones.filter((x) => x.unlocked).length;
  return (
    <>
      <Card>
        <div className="card-title">
          <div className="eyebrow">Week score</div>
          <span className="chip">{g.week.label}</span>
        </div>
        <BarChart values={weeks.map((w) => w.score)} labels={weeks.map((w) => `${Number(w.start.slice(8))}`)} target={70} label="Weekly scores" annotations={weeks.map((w) => String(w.score))} slots={12} />
        <div className="grid3" style={{ marginTop: 12 }}>
          <Stat v={g.streak} k="Week streak" />
          <Stat v={g.logStreak} k="Days logged" />
          <Stat v={g.noSpend} k="No-spend run" />
        </div>
        <div className="tiny muted" style={{ marginTop: 10 }}>
          40 on-budget days · 25 logging (or a no-spend check-in) · 15 no wants over budget · 20 money into savings. 70+ keeps the streak.
        </div>
      </Card>
      <div className="between" style={{ padding: '0 4px' }}>
        <span className="eyebrow">Milestones</span>
        <span className="small muted num">{unlocked}/{g.milestones.length}</span>
      </div>
      <div className="trophies">
        {g.milestones.map((x) => <TrophyTile key={x.id} x={x} />)}
      </div>
      <button type="button" className="btn ghost sm" onClick={() => go('wishlist')}>Open the wishlist</button>
    </>
  );
}

function TrophyTile({ x }: { x: Milestone }) {
  const I = GROUP_ICON[x.group];
  return (
    <div className={`card trophy${x.unlocked ? ' on' : ''}`}>
      <span className="t-ic"><I /></span>
      <div>
        <div className="t-title">{x.title}</div>
        <div className="t-detail">{x.unlocked && x.at ? `Unlocked ${fmtDay(toISO(new Date(x.at)))}` : x.detail}</div>
      </div>
      {!x.unlocked && <PaceBar value={x.progress} label={`${Math.round(x.progress * 100)}%`} />}
    </div>
  );
}

/** Where the net worth sits: cash, savings, investments, real estate & land, vehicles & other, minus debts. */
function WorthBreakdown({ m }: { m: Model }) {
  const rows = netWorthBreakdown(m.accounts, m.transactions, m.snapshots, m.today);
  if (rows.length < 2) return null;
  const max = Math.max(...rows.map((r) => Math.abs(r.value)), 1);
  return (
    <div className="nw-break" role="list" aria-label="Net worth by kind">
      {rows.map((r) => (
        <div key={r.group} className="nw-row" role="listitem">
          <div className="between small">
            <span>{WORTH_LABEL[r.group]}</span>
            <span className={`num${r.value < 0 ? ' muted' : ''}`}><Amount c={r.value} currency={m.currency} whole="auto" /></span>
          </div>
          <PaceBar value={Math.abs(r.value) / max} label={WORTH_LABEL[r.group]} />
        </div>
      ))}
    </div>
  );
}

/** With several currency pots: an approximate combined net worth from the manual rates (never used anywhere else). */
function ApproxTotal({ pots }: { pots: Pots }) {
  const main = pots[0]!.m;
  const total = approxTotal(pots.map((p) => ({ currency: p.currency, net: p.m.netWorth.net })), main.currency, main.settings.rates);
  return (
    <div className="nw-approx small">
      {total !== undefined ? (
        <>
          All currencies ≈ <b className="num"><Amount c={total} currency={main.currency} whole="always" /></b> at your rates.{' '}
        </>
      ) : (
        'Each currency is counted on its own. '
      )}
      <a className="muted" href={href('settings/currencies')}>{total !== undefined ? 'Rates' : 'Add rates for a rough total'}</a>
    </div>
  );
}
