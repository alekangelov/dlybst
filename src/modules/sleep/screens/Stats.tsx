import { useMemo } from 'react';
import { addDays, fmtDay } from '../../../core/dates';
import { LineChart } from '../../../ui/charts';
import { Card, Header, Stat } from '../../../ui/kit';
import { fmtClock, fmtDur, fmtHours } from '../domain/time';
import { trends } from '../domain/trends';
import type { SleepM } from '../model';

const dash = '–';

/** 30-day duration, midpoint consistency, weekday vs weekend. */
export function Stats({ m }: { m: SleepM }) {
  const t = useMemo(() => trends(m.nights, m.today, 30), [m.nights, m.today]);
  const { s } = m;
  const from = fmtDay(addDays(m.today, -29));
  return (
    <div className="screen">
      <Header title="Sleep stats" />

      <Card>
        <div className="eyebrow">Hours slept · 30 days</div>
        {t.duration.length ? (
          <LineChart
            label="Hours slept per night, last 30 days"
            line={t.duration}
            format={(v) => `${fmtHours(v)} h`}
            leftLabel={from}
            rightLabel="Today"
          />
        ) : (
          <div className="small muted sl-note">No nights in the last 30 days.</div>
        )}
        <div className="grid3 sl-stats">
          <Stat v={s.avg7 !== undefined ? fmtDur(s.avg7) : dash} k="Avg 7" />
          <Stat v={s.avg30 !== undefined ? fmtDur(s.avg30) : dash} k="Avg 30" />
          <Stat v={t.avgQuality !== undefined ? `${fmtHours(t.avgQuality)}/5` : dash} k="Quality" />
        </div>
      </Card>

      <Card>
        <div className="eyebrow">Midpoint of sleep · 30 days</div>
        {t.midpoint.length > 1 ? (
          <LineChart label="Sleep midpoint per night, last 30 days" line={t.midpoint} format={fmtClock} leftLabel={from} rightLabel="Today" />
        ) : (
          <div className="small muted sl-note">Log a few nights to see your rhythm.</div>
        )}
        <div className="grid2 sl-stats">
          <Stat v={s.sigma !== undefined ? `±${fmtDur(s.sigma)}` : dash} k="Spread, 14 nights" />
          <Stat v={<span className="num">{s.steadyStreak.best}</span>} k="Best steady run" />
        </div>
        <div className="small muted sl-note">The tighter the spread, the steadier your body clock. Under ±30 min is very regular.</div>
      </Card>

      <Card>
        <div className="eyebrow">Social jetlag</div>
        <div className="hero-title num">{s.jetlag !== undefined ? fmtDur(s.jetlag) : dash}</div>
        <div className="small muted">
          {s.jetlag !== undefined && t.shift !== undefined && Math.abs(t.shift) >= 1
            ? `Weekend nights are centred ${fmtDur(t.shift)} ${t.shift > 0 ? 'later' : 'earlier'} than weeknights (last 30 days).`
            : 'Needs a couple of weekend and weeknights.'}
        </div>
        <div className="grid2 sl-stats">
          <Stat v={t.work.avgMin !== undefined ? fmtDur(t.work.avgMin) : dash} k={`Weeknights${t.work.mid !== undefined ? ` · ${fmtClock(t.work.mid)}` : ''}`} />
          <Stat v={t.free.avgMin !== undefined ? fmtDur(t.free.avgMin) : dash} k={`Fri & Sat${t.free.mid !== undefined ? ` · ${fmtClock(t.free.mid)}` : ''}`} />
        </div>
      </Card>

      <Card>
        <div className="grid3">
          <Stat v={<span className="num">{s.total}</span>} k="Nights logged" />
          <Stat v={<span className="num">{s.logStreak.current}</span>} k="Log streak" />
          <Stat v={<span className="num">{s.targetStreak.best}</span>} k="Best on target" />
        </div>
      </Card>
    </div>
  );
}
