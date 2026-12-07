import { addDays } from '../../../core/dates';
import { BarChart } from '../../../ui/charts';
import { Card, CountUp, Empty, Header, Stat } from '../../../ui/kit';
import { donePerWeek, onTimeRate } from '../domain/history';
import type { HomeModel } from '../model';

const pct = (r?: number) => (r === undefined ? '–' : `${Math.round(r * 100)}%`);

/** Done per week and how often things get done on time. */
export function Stats({ m }: { m: HomeModel }) {
  const weeks = donePerWeek(m.log, m.today, 8);
  const last30 = onTimeRate(m.log, addDays(m.today, -29));
  const total = weeks.reduce((n, w) => n + w.done, 0);
  return (
    <div className="screen">
      <Header title="Stats" />
      <Card>
        <div className="grid3">
          <Stat v={<span className="num">{pct(m.onTime.rate)}</span>} k="On time" />
          <Stat v={<span className="num"><CountUp value={m.streak} /></span>} k="Days clear" />
          <Stat v={<span className="num"><CountUp value={last30.total} /></span>} k="Done · 30 d" />
        </div>
      </Card>
      <Card>
        <div className="card-title">
          <span className="eyebrow">Done per week</span>
          <span className="small muted num">{m.week.label}</span>
        </div>
        {total === 0 ? (
          <Empty title="Nothing done yet" text="Tap Done on a chore and it shows up here." />
        ) : (
          <BarChart
            values={weeks.map((w) => w.done)}
            labels={weeks.map((w) => String(Number(w.start.slice(8, 10))))}
            annotations={weeks.map((w) => (w.done ? String(w.done) : ''))}
            label={`Chores done per week, last 8 weeks: ${weeks.map((w) => w.done).join(', ')}`}
          />
        )}
      </Card>
      <Card>
        <div className="grid3">
          <Stat v={<span className="num">{pct(last30.rate)}</span>} k="On time · 30 d" />
          <Stat v={<span className="num">{m.best}</span>} k="Best run" />
          <Stat v={<span className="num">{m.onTime.total}</span>} k="Done ever" />
        </div>
      </Card>
    </div>
  );
}
