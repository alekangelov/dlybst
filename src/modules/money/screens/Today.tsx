import { CircleCheck, CloudDownload, Hourglass, Repeat, Scale, Settings as Gear } from 'lucide-react';
import { useMemo, useState } from 'react';
import { exportBackupFile } from '../db/exportFile';
import { addDays, DOW_SHORT, dowShort, fmtDay, fmtRelDay, weekStart } from '../domain/dates';
import { detectRecurring } from '../domain/detect';
import { goalProgress } from '../domain/goals';
import { Money } from '../domain/money';
import { dueSoon } from '../domain/recurring';
import { isReady, readyIn } from '../domain/wishlist';
import { href } from '../router';
import { db, repo } from '../store';
import { Ring } from '../ui/charts';
import { Amount, Card, CatBadge, Header, PaceBar } from '../ui/kit';
import { toast } from '../ui/toast';
import { type Gamify, goalCurrent } from './gamify';
import type { Model } from './model';
import { AffordSheet, TxRow } from './parts';

const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function Today({ m, g }: { m: Model; g: Gamify }) {
  const [afford, setAfford] = useState(false);
  const s = m.safe;
  const fmt = (c: number) => Money.format(c, m.currency, { whole: 'auto' });
  const d = m.today;
  const eyebrow = `${DAYS_LONG[DOW_SHORT.indexOf(dowShort(d))]} ${Number(d.slice(8))} ${MONTHS_LONG[Number(d.slice(5, 7)) - 1]}`;
  const noSpendToday = m.facts.noSpend.has(d);

  return (
    <div className="screen">
      <Header
        eyebrow={eyebrow}
        title="Today"
        right={
          <a className="icon-btn" href={href('settings')} aria-label="Settings">
            <Gear />
          </a>
        }
      />

      <Card className="safe">
        <div className="safe-row">
          <div className="grow">
            <div className="eyebrow">Safe to spend today</div>
            <div className={`safe-num${s.today < 0 ? ' neg' : ''}`}>
              <Amount c={s.today} currency={m.currency} whole="always" count />
            </div>
            <div className="safe-sub">
              <b className="num">{fmt(s.perDay)}</b>/day · {s.daysLeft === 1 ? 'payday tomorrow' : `${s.daysLeft} days to payday`}
            </div>
          </div>
          <Ring value={s.used} size={84} stroke={7} label={`${Math.round(s.used * 100)}% of the flexible budget used`}>
            <div className="ring-c">
              <div className="v num">{Math.round(s.used * 100)}%</div>
              <div className="k">used</div>
            </div>
          </Ring>
        </div>
        {s.today < 0 && <div className="small warn-text" style={{ marginTop: 8 }}>Over today’s allowance. {s.daysLeft > 1 ? `Tomorrow resets to ${fmt(s.tomorrow)}/day.` : 'Payday tomorrow.'}</div>}
        {s.limitedBy === 'cash' && s.flexAvailable > 0 && <div className="chip warn" style={{ marginTop: 10 }}>Limited by cash, not budget</div>}
        <div className="safe-meta">
          <div>
            <div className="v num">{fmt(s.week)}</div>
            <div className="k">This week</div>
          </div>
          <div>
            <div className="v num">{fmt(s.pool)}</div>
            <div className="k">To payday</div>
          </div>
          <div>
            <div className="v num">{fmt(s.billsLeft)}</div>
            <div className="k">Bills due</div>
          </div>
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <button type="button" className="btn secondary sm grow" onClick={() => setAfford(true)}>
            <Scale size={18} /> Afford it?
          </button>
          {s.spentToday <= 0 && (
            <button
              type="button"
              className={`btn sm grow ${noSpendToday ? 'primary' : 'secondary'}`}
              aria-pressed={noSpendToday}
              aria-label={noSpendToday ? 'No-spend day logged. Tap to undo.' : 'Log today as a no-spend day'}
              onClick={async () => {
                const on = await repo.toggleNoSpend(d);
                if (on) toast(g.noSpend + 1 > 1 ? `No-spend streak: ${g.noSpend + 1} days` : 'No-spend day logged');
              }}
            >
              <CircleCheck size={18} /> {noSpendToday ? 'No-spend day' : `Spent ${Money.format(0, m.currency, { whole: true })}`}
            </button>
          )}
        </div>
      </Card>

      <WeekStrip m={m} />
      <Bills m={m} />
      <Detective m={m} />
      <WishCard m={m} />
      <Recent m={m} />
      <Goals m={m} />
      <ScoreCard m={m} g={g} />
      <BackupNudge m={m} />
      <AffordSheet m={m} open={afford} onClose={() => setAfford(false)} />
    </div>
  );
}

function WeekStrip({ m }: { m: Model }) {
  const start = weekStart(m.today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const budget = m.facts.budgetFor(m.today);
  const vals = days.map((d) => m.facts.spend.get(d) ?? 0);
  const max = Math.max(budget * 1.5, ...vals, 1);
  const spent = vals.reduce((a, b) => a + b, 0);
  const elapsed = days.filter((d) => d <= m.today).length;
  return (
    <Card>
      <div className="card-title">
        <div className="eyebrow">This week</div>
        <div className="small muted num">
          {Money.format(spent, m.currency, { whole: true })} of {Money.format(budget * elapsed, m.currency, { whole: true })} so far
        </div>
      </div>
      <div className="wbars">
        {days.map((d, i) => {
          const v = vals[i]!;
          const future = d > m.today;
          const cls = future ? 'future' : v === 0 ? '' : v <= budget ? 'under' : 'over';
          const ns = m.facts.noSpend.has(d) && v === 0;
          return (
            <div key={d} className={`wbar ${cls}${d === m.today ? ' today' : ''}`} title={`${fmtDay(d)}: ${Money.format(v, m.currency)}`}>
              <div className="wbar-col">
                {!future && v > 0 && <i style={{ top: `${(1 - Math.max(0.04, v / max)) * 100}%` }} />}
                <u style={{ bottom: `${(budget / max) * 100}%`, borderTop: '1.5px dashed var(--muted)' }} />
              </div>
              <span className={`wbar-dot${ns ? '' : ' off'}`} aria-label={ns ? 'No-spend day' : undefined} />
              <span className="wbar-l">{DOW_SHORT[i]![0]}</span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Bills({ m }: { m: Model }) {
  const due = dueSoon(m.recurring, m.today, 7);
  if (!due.length) return null;
  return (
    <Card flush>
      <div className="card-title" style={{ padding: '12px 0 0', marginBottom: 0 }}>
        <div className="eyebrow">Upcoming bills</div>
        <a className="small muted" href={href('stats/recurring')}>All</a>
      </div>
      {due.slice(0, 5).map((o) => {
        const c = o.rec.categoryId ? m.catIndex.get(o.rec.categoryId) : undefined;
        const overdue = o.date < m.today;
        return (
          <div key={`${o.rec.id}${o.date}`} className="list-row" style={{ cursor: 'default' }}>
            <CatBadge icon={c?.icon} />
            <span className="grow">
              <div className="tx-name">{o.rec.name}</div>
              <div className={`tx-sub${overdue ? ' warn-text' : ''}`}>{overdue ? `Overdue since ${fmtDay(o.date)}` : fmtRelDay(o.date, m.today)}{o.rec.autoPost ? ' · auto' : ''}</div>
            </span>
            <span className="tx-amt"><Amount c={-o.rec.amount} currency={m.currency} /></span>
            {!o.rec.autoPost && o.date === o.rec.nextDate && (
              <button type="button" className="btn secondary sm" onClick={() => repo.markPaid(o.rec.id, o.date > m.today ? m.today : o.date).then(() => toast(`${o.rec.name} marked paid`))}>
                Paid
              </button>
            )}
          </div>
        );
      })}
    </Card>
  );
}

function Detective({ m }: { m: Model }) {
  const sugg = useMemo(() => detectRecurring(m.transactions, m.recurring, m.today, m.settings.dismissed), [m.transactions, m.recurring, m.today, m.settings.dismissed]);
  const s = sugg[0];
  if (!s) return null;
  const per = s.cadence === 'monthly' ? 'month' : s.cadence === 'weekly' ? 'week' : 'year';
  return (
    <Card>
      <div className="callout">
        <Repeat />
        <div className="grow">
          <div className="eyebrow">Looks like a subscription</div>
          <div className="h3" style={{ marginTop: 4 }}>
            {s.payee} · <Amount c={-s.amount} currency={m.currency} />/{per}
          </div>
          <div className="small muted">{s.count} charges in a steady rhythm. Next around {fmtDay(s.nextDate)}.</div>
          <div className="row" style={{ marginTop: 12 }}>
            <button type="button" className="btn primary sm" onClick={() => repo.acceptSuggestion(s).then(() => toast(`Tracking ${s.payee}`))}>
              Track it
            </button>
            <button type="button" className="btn ghost sm" onClick={() => repo.dismissSuggestion(s.key)}>
              Not recurring
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
}

function WishCard({ m }: { m: Model }) {
  const now = Date.now();
  const waiting = m.wishes.filter((w) => w.status === 'waiting').sort((a, b) => a.until - b.until);
  const w = waiting[0];
  if (!w) return null;
  const ready = isReady(w, now);
  return (
    <a className="card callout" href={href('wishlist')} style={{ display: 'flex' }}>
      <Hourglass />
      <div className="grow">
        <div className="eyebrow">Wishlist{waiting.length > 1 ? ` · ${waiting.length} waiting` : ''}</div>
        <div className="h3" style={{ marginTop: 4 }}>
          {w.name} · <Amount c={w.amount} currency={m.currency} />
        </div>
        <div className={`small ${ready ? '' : 'muted'}`}>{ready ? 'Cool-off over. Still want it?' : readyIn(w, now)}</div>
      </div>
    </a>
  );
}

function Recent({ m }: { m: Model }) {
  const recent = [...m.transactions].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1)).filter((t) => !(t.transferId && t.amount > 0)).slice(0, 5);
  return (
    <Card flush>
      <div className="card-title" style={{ padding: '12px 0 0', marginBottom: 0 }}>
        <div className="eyebrow">Recent</div>
        <a className="small muted" href={href('history')}>All</a>
      </div>
      {recent.length ? (
        recent.map((t) => <TxRow key={t.id} m={m} t={t} showDate />)
      ) : (
        <div className="empty" style={{ padding: '8px 0 14px' }}>
          <div className="h3">Nothing logged yet</div>
          <div className="small">Tap Add. It takes three seconds.</div>
        </div>
      )}
    </Card>
  );
}

function Goals({ m }: { m: Model }) {
  const goals = m.goals.filter((g) => !g.doneAt).slice(0, 3);
  if (!goals.length) return null;
  return (
    <Card>
      <div className="card-title">
        <div className="eyebrow">Goals</div>
        <a className="small muted" href={href('settings/goals')}>Edit</a>
      </div>
      <div className="stack" style={{ gap: 14 }}>
        {goals.map((g) => {
          const p = goalProgress(goalCurrent(m, g), g.target, m.today, g.by);
          return (
            <div key={g.id}>
              <div className="between" style={{ marginBottom: 6 }}>
                <span style={{ fontWeight: 500 }}>{g.name}</span>
                <span className="small num">
                  <Amount c={p.current} currency={m.currency} whole="always" /> <span className="muted">/ {Money.format(g.target, m.currency, { whole: 'always' })}</span>
                </span>
              </div>
              <PaceBar value={p.pct} label={`${g.name} ${Math.round(p.pct * 100)}%`} />
              {p.perMonth !== undefined && <div className="tiny muted" style={{ marginTop: 5 }}>{Money.format(p.perMonth, m.currency, { whole: true })}/month to make {fmtDay(g.by!)}</div>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function ScoreCard({ m, g }: { m: Model; g: Gamify }) {
  return (
    <a className="card" href={href('stats/trophies')} style={{ display: 'block' }}>
      <div className="card-title">
        <div className="eyebrow">Week score</div>
        <span className="chip">{g.streak > 0 ? `${g.streak}-week streak` : 'Streak at 70+'}</span>
      </div>
      <div className="between">
        <div>
          <div className="score-big num">{g.week.score}</div>
          <div className="small muted">{g.week.label}</div>
        </div>
        <div className="stack" style={{ gap: 4, textAlign: 'right' }}>
          <span className="small"><b className="num">{g.logStreak}</b> <span className="muted">days logged</span></span>
          <span className="small"><b className="num">{g.noSpend}</b> <span className="muted">no-spend streak</span></span>
        </div>
      </div>
      <div className="score-parts">
        <Part v={g.week.parts.under} max={40} k="On budget" />
        <Part v={g.week.parts.logged} max={25} k="Logged" />
        <Part v={g.week.parts.impulse} max={15} k="Wants" />
        <Part v={g.week.parts.saved} max={20} k="Saved" />
      </div>
      {m.facts.since === m.today && <div className="tiny muted" style={{ marginTop: 10 }}>Day one. Scores build from here.</div>}
    </a>
  );
}

function Part({ v, max, k }: { v: number; max: number; k: string }) {
  return (
    <div>
      <div className="v num">
        {v}
        <span className="muted" style={{ fontWeight: 500 }}>/{max}</span>
      </div>
      <div className="k">{k}</div>
    </div>
  );
}

function BackupNudge({ m }: { m: Model }) {
  const last = m.settings.lastBackupAt;
  const days = last ? Math.floor((Date.now() - last) / 86_400_000) : undefined;
  if (m.transactions.length < 15 || (days !== undefined && days < 14)) return null;
  return (
    <Card>
      <div className="callout warn">
        <CloudDownload />
        <div className="grow">
          <div className="h3">Back up your data</div>
          <div className="small muted">{days === undefined ? 'Never backed up.' : `Last backup ${days} days ago.`} Everything lives on this phone only.</div>
          <button
            type="button"
            className="btn secondary sm"
            style={{ marginTop: 10 }}
            onClick={() => exportBackupFile(db).then((ok) => ok && toast('Backup saved')).catch((e: Error) => toast(`Backup failed: ${e.message}`))}
          >
            Export backup
          </button>
        </div>
      </div>
    </Card>
  );
}
