import { dowShort, longDay } from '../../../core/dates';
import { BarChart } from '../../../ui/charts';
import { Card, Header, Stat } from '../../../ui/kit';
import { DEBT_WARN } from '../domain/summary';
import { clockOf, fmtClock, fmtDur, fmtHours } from '../domain/time';
import type { SleepM } from '../model';
import { href } from '../router';

const dash = '–';

/** Module home: last night, debt, consistency, tonight's bedtime, 14 nights. */
export function Home({ m }: { m: SleepM }) {
  const { s, settings } = m;
  const nap = m.napMin.get(m.today);
  return (
    <div className="screen">
      <Header eyebrow={longDay(m.today)} title="Sleep" />

      <Card className="hero">
        <div className="eyebrow">Last night</div>
        {s.last && s.lastMin !== undefined ? (
          <>
            <div className="hero-title num">{fmtDur(s.lastMin)}</div>
            <div className="small muted num">
              {fmtClock(clockOf(s.last.bedAt))} – {fmtClock(clockOf(s.last.wakeAt))}
              {s.last.quality !== undefined && ` · quality ${s.last.quality}/5`}
              {nap ? ` · nap ${fmtDur(nap)}` : ''}
            </div>
          </>
        ) : (
          <>
            <div className="hero-title">Not logged</div>
            <div className="small muted num">
              Usually {fmtClock(s.usual.bed)} – {fmtClock(s.usual.wake)}
            </div>
            <a className="btn primary block sl-cta" href={href('add')}>Log last night</a>
          </>
        )}
      </Card>

      <Card>
        <div className="grid3">
          <Stat v={<span className={s.debt >= DEBT_WARN ? 'warn-text' : undefined}>{s.debt > 0 ? fmtDur(s.debt) : 'None'}</span>} k="Sleep debt" />
          <Stat v={s.sigma !== undefined ? `±${fmtDur(s.sigma)}` : dash} k="Consistency" />
          <Stat v={fmtClock(s.bedBy)} k="Bed by" />
        </div>
        <div className="small muted sl-note">
          Tonight: in bed by {fmtClock(s.bedBy)} for {fmtDur(settings.targetMin)} before your usual {fmtClock(s.usual.wake)}.
        </div>
      </Card>

      <Card>
        <div className="between">
          <div className="eyebrow">Last 14 nights</div>
          <span className="small muted num">target {fmtHours(settings.targetMin / 60)} h</span>
        </div>
        <BarChart
          label={`Hours slept, last 14 nights, target ${fmtHours(settings.targetMin / 60)} hours`}
          values={s.last14.map((x) => (x.min ?? 0) / 60)}
          labels={s.last14.map((x) => dowShort(x.date).slice(0, 1))}
          target={settings.targetMin / 60}
          markHit
          highlight={s.last14.map((x) => !!x.min).lastIndexOf(true)}
          height={120}
        />
      </Card>

      <Card>
        <div className="grid3">
          <Stat v={s.avg7 !== undefined ? fmtDur(s.avg7) : dash} k="Avg 7 nights" />
          <Stat v={s.avg30 !== undefined ? fmtDur(s.avg30) : dash} k="Avg 30 nights" />
          <Stat v={<span className="num">{s.targetStreak.current}</span>} k="On target run" />
        </div>
      </Card>
      <div className="s-foot">
        Sleep debt adds up what you missed of your {fmtDur(settings.targetMin)} target over the last 14 days. A longer night repays up to 1 h of it.
      </div>
    </div>
  );
}
