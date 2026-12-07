import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { budgetId, type CatBudget, periodOverview, totals, uncategorisedSpend } from '../domain/budget';
import { fmtDay, monthShort, type Period, periodLabel, shiftPeriod } from '../domain/dates';
import { inRange, spendByCategory } from '../domain/ledger';
import { Money } from '../domain/money';
import type { CategoryGroup } from '../domain/types';
import { href } from '../router';
import { repo } from '../store';
import { BarChart } from '../ui/charts';
import { Amount, Card, CatBadge, Empty, Header, MoneyInput, PaceBar, Toggle } from '../ui/kit';
import type { Model } from './model';
import { TxList } from './parts';

const GROUPS: { g: CategoryGroup; label: string }[] = [
  { g: 'needs', label: 'Needs' },
  { g: 'wants', label: 'Wants' },
  { g: 'savings', label: 'Savings' },
];

/** Period offset survives drilling into a category and back. */
let offsetMemo = 0;

export function Budget({ m, path }: { m: Model; path: string[] }) {
  const [offset, setOffsetState] = useState(offsetMemo);
  const setOffset = (n: number) => {
    offsetMemo = n;
    setOffsetState(n);
  };
  const p = offset === 0 ? m.period : shiftPeriod(m.period, offset, m.startDay);
  if (path[0]) return <CategoryDetail m={m} id={path[0]} p={p} />;
  const rows = m.rowsFor(p);
  const o = periodOverview(rows, uncategorisedSpend(p, m.ctx));
  const unc = uncategorisedSpend(p, m.ctx);
  const { spent, elapsed, over, tight, projected } = o;
  const t = { available: o.available };
  const anyBudget = rows.some((r) => r.limit > 0);

  return (
    <div className="screen">
      <Header
        eyebrow={periodLabel(p)}
        title="Budget"
        right={
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="icon-btn" aria-label="Previous period" onClick={() => setOffset(offset - 1)}>
              <ChevronLeft />
            </button>
            <button type="button" className="icon-btn" aria-label="Next period" disabled={offset >= 1} onClick={() => setOffset(offset + 1)}>
              <ChevronRight />
            </button>
          </div>
        }
      />

      <Card>
        <div className="between">
          <div>
            <div className="eyebrow">{offset === 0 ? 'Left this period' : offset < 0 ? 'Result' : 'Planned'}</div>
            <div className="safe-num" style={{ fontSize: 40 }}>
              <Amount c={t.available - spent} currency={m.currency} whole="always" count />
            </div>
            <div className="small muted num">
              {Money.format(spent, m.currency, { whole: true })} spent of {Money.format(t.available, m.currency, { whole: true })}
            </div>
          </div>
          <div className="stack" style={{ gap: 6, alignItems: 'flex-end' }}>
            {over > 0 && <span className="chip warn">{over} over</span>}
            {tight > 0 && <span className="chip warn">{tight} tight</span>}
            {!over && !tight && anyBudget && <span className="chip">On track</span>}
          </div>
        </div>
        <div style={{ marginTop: 14 }}>
          <PaceBar value={t.available > 0 ? spent / t.available : 0} pace={elapsed} over={spent > t.available} label="Total spent" />
        </div>
        {offset === 0 && t.available > 0 && (
          <div className="tiny muted" style={{ marginTop: 8 }}>
            Projected {Money.format(projected, m.currency, { whole: true })} by {fmtDay(p.end)}
            {projected > t.available ? <span className="warn-text"> · {Money.format(projected - t.available, m.currency, { whole: true })} over</span> : null}
          </div>
        )}
      </Card>

      {!anyBudget && (
        <Card>
          <Empty title="No budgets yet" text="Give categories a monthly limit to see pace and the safe-to-spend number." action={<a className="btn primary sm" href={href('settings/categories')}>Set budgets</a>} />
        </Card>
      )}

      {GROUPS.map(({ g, label }) => {
        const rs = rows.filter((r) => r.cat.group === g && (r.limit > 0 || r.spent !== 0 || r.carry !== 0));
        if (!rs.length) return null;
        const gt = totals(rs);
        return (
          <Card key={g} flush>
            <div className="group-head">
              <span className="eyebrow">{label}</span>
              <span className="small muted num">
                {Money.format(gt.spent, m.currency, { whole: true })} / {Money.format(gt.available, m.currency, { whole: true })}
              </span>
            </div>
            {rs.map((r, i) => (
              <Row key={r.cat.id} m={m} r={r} delay={i * 30} />
            ))}
          </Card>
        );
      })}

      {unc > 0 && (
        <Card>
          <div className="between">
            <span>Uncategorised</span>
            <b className="num"><Amount c={unc} currency={m.currency} /></b>
          </div>
          <div className="tiny muted" style={{ marginTop: 4 }}>Counts against your flexible budget. Tap a transaction to categorise it.</div>
        </Card>
      )}
    </div>
  );
}

function Row({ m, r, delay }: { m: Model; r: CatBudget; delay: number }) {
  const left = r.left;
  const sub =
    r.limit === 0 && r.carry === 0
      ? `${Money.format(r.spent, m.currency, { whole: true })} spent · no budget`
      : `${Money.format(r.spent, m.currency, { whole: true })} of ${Money.format(r.available, m.currency, { whole: true })}${r.fixed && r.cat.group !== 'savings' ? ' · bill' : ''}${r.status === 'tight' ? ' · ahead of pace' : ''}`;
  return (
    <a className="bud" href={href(`budget/${r.cat.id}`)}>
      <div className="bud-top">
        <CatBadge icon={r.cat.icon} />
        <div className="grow">
          <div className="bud-name">{r.cat.name}</div>
          <div className={`tx-sub${r.status === 'tight' ? ' warn-text' : ''}`}>{sub}</div>
        </div>
        <div className="bud-left num">
          <span className={left < 0 ? 'warn-text' : ''}>{Money.format(Math.abs(left), m.currency, { whole: true })}</span>
          <small>{r.cat.group === 'savings' ? (left <= 0 ? 'done' : 'to go') : left < 0 ? 'over' : 'left'}</small>
        </div>
      </div>
      {r.available > 0 && <PaceBar value={r.spent / r.available} pace={r.fixed ? undefined : r.elapsed} over={r.status === 'over'} label={`${r.cat.name} spent`} delay={120 + delay} />}
    </a>
  );
}

function CategoryDetail({ m, id, p }: { m: Model; id: string; p: Period }) {
  const r = m.rowsFor(p).find((x) => x.cat.id === id);
  const cat = m.catIndex.get(id);
  const main = m.settings.mainCurrency ?? m.currency;
  if (!cat) return <div className="screen"><Header backTo="budget" backLabel="Budget" title="Not found" /></div>;
  const override = m.budgets.find((b) => b.id === budgetId(p.key, id));
  const txs = inRange(m.transactions, p.start, p.end).filter((t) => t.categoryId === id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const hist = Array.from({ length: 6 }, (_, i) => shiftPeriod(p, i - 5, m.startDay));
  const vals = hist.map((q) => Math.max(0, spendByCategory(inRange(m.transactions, q.start, q.end), m.catIndex).get(id) ?? 0));
  const fmt = (c: number) => Money.format(c, m.currency, { whole: 'auto' });

  return (
    <div className="screen">
      <Header backTo="budget" backLabel="Budget" eyebrow={periodLabel(p)} title={cat.name} right={<CatBadge icon={cat.icon} />} />
      {r && (
        <Card>
          <div className="grid3">
            <div className="stat"><div className="v num">{fmt(r.spent)}</div><div className="k">Spent</div></div>
            <div className="stat"><div className={`v num${r.left < 0 ? ' warn-text' : ''}`}>{fmt(r.left)}</div><div className="k">{r.left < 0 ? 'Over' : 'Left'}</div></div>
            <div className="stat"><div className="v num">{fmt(r.projected)}</div><div className="k">Projected</div></div>
          </div>
          {r.available > 0 && (
            <div style={{ marginTop: 14 }}>
              <PaceBar value={r.spent / r.available} pace={r.fixed ? undefined : r.elapsed} over={r.status === 'over'} label="Spent" />
              <div className="tiny muted" style={{ marginTop: 6 }}>
                {r.fixed ? 'Fixed bill: pace doesn’t apply.' : `Pace allows ${fmt(r.expected)} by today.`}
                {r.carry !== 0 && ` Includes ${fmt(r.carry)} ${r.carry > 0 ? 'rolled over' : 'overspend carried in'}.`}
              </div>
            </div>
          )}
        </Card>
      )}

      <section className="s-group">
        <div className="card flush">
          <div className="list-row s-row">
            <span className="grow">
              This period
              <div className="s-sub">{override ? 'Custom for this period' : 'Uses the default'}</div>
            </span>
            <span className="s-num">
              <MoneyInput value={override?.limit ?? cat.limit} label="Limit this period" placeholder="0" onCommit={(v) => repo.setBudget(p.key, id, v === cat.limit ? undefined : (v ?? 0), m.currency, main)} />
              <span className="s-unit">{Money.symbol(m.currency)}</span>
            </span>
          </div>
          <div className="list-row s-row">
            <span className="grow">Default monthly</span>
            <span className="s-num">
              <MoneyInput value={cat.limit} label="Default limit" placeholder="0" onCommit={(v) => repo.setDefaultLimit(cat.id, v || undefined, m.currency, main)} />
              <span className="s-unit">{Money.symbol(m.currency)}</span>
            </span>
          </div>
          <div className="list-row s-row">
            <span className="grow">
              Roll over
              <div className="s-sub">Unused money (or overspend) carries into next period</div>
            </span>
            <Toggle checked={!!cat.rollover} label="Roll over" onChange={(v) => repo.patchCategory(cat.id, { rollover: v })} />
          </div>
        </div>
        {override && (
          <button type="button" className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => repo.setBudget(p.key, id, undefined, m.currency, main)}>
            Reset to default
          </button>
        )}
      </section>

      {vals.some((v) => v > 0) && (
        <Card>
          <div className="eyebrow" style={{ marginBottom: 10 }}>Last 6 periods</div>
          <BarChart values={vals} labels={hist.map((q) => monthShort(q.end))} target={r?.limit || undefined} label={`${cat.name} spend by period`} annotations={vals.map((v) => (v ? Money.format(v, m.currency, { whole: 'always', compact: true }) : ''))} />
        </Card>
      )}

      <Card flush>
        {txs.length ? <TxList m={m} txs={txs} /> : <Empty title="Nothing spent here this period" />}
      </Card>
    </div>
  );
}
