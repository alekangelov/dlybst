import { addDays, fmtDay } from '../../../core/dates';
import { BarChart } from '../../../ui/charts';
import { Card, Empty, Header, Stat } from '../../../ui/kit';
import type { PeopleModel } from '../domain/derive';
import { countsByPerson } from '../domain/history';
import { href } from '../router';

export function Stats({ m }: { m: PeopleModel }) {
  const from = addDays(m.today, -89);
  const counts = countsByPerson(m.people, m.log, from, m.today);
  const most = counts.filter((c) => c.count > 0).slice(0, 3);
  const least = [...counts].reverse().slice(0, 3);
  const avg = m.weeks.reduce((s, w) => s + w.count, 0) / Math.max(1, m.weeks.length);
  return (
    <div className="screen">
      <Header eyebrow="People" title="Stats" />
      <Card>
        <div className="grid3">
          <Stat v={<span className="num">{m.thisWeek}</span>} k="This week" />
          <Stat v={<span className="num">{m.streak.current}</span>} k="Days clear" />
          <Stat v={<span className="num">{m.streak.best}</span>} k="Best run" />
        </div>
      </Card>
      <Card>
        <div className="card-title">
          <span className="eyebrow">Contacts per week</span>
          <span className="small muted num">avg {Math.round(avg * 10) / 10}</span>
        </div>
        {m.log.length ? (
          <BarChart
            values={m.weeks.map((w) => w.count)}
            labels={m.weeks.map((w, i) => (i % 3 === 0 || i === m.weeks.length - 1 ? fmtDay(w.start) : ''))}
            label={`Contacts per week, last ${m.weeks.length} weeks`}
          />
        ) : (
          <Empty title="Nothing logged yet" />
        )}
      </Card>
      {counts.length > 0 && (
        <section className="s-group">
          <div className="eyebrow s-cap">Last 90 days</div>
          <Card flush>
            {most.length > 0 && <div className="eyebrow pp-sub">Most in touch</div>}
            {most.map((c) => (
              <a key={c.person.id} className="list-row" href={href(`person/${c.person.id}`)}>
                <span className="grow">{c.person.name}</span>
                <span className="small muted num">{c.count}</span>
              </a>
            ))}
            <div className="eyebrow pp-sub">Least in touch</div>
            {least.map((c) => (
              <a key={c.person.id} className="list-row" href={href(`person/${c.person.id}`)}>
                <span className="grow">{c.person.name}</span>
                <span className={`small num ${c.count === 0 ? 'warn-text' : 'muted'}`}>{c.count}</span>
              </a>
            ))}
          </Card>
        </section>
      )}
    </div>
  );
}
