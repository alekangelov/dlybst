import { BaseContext } from '../../core/router';
import { BarChart } from '../../ui/charts';
import { Card, LinkRow, Stat } from '../../ui/kit';
import type { PeopleModel } from './model';
import { base } from './router';

/** People's block on the Stats tab. */
export default function PeopleStats({ m }: { m: PeopleModel }) {
  if (!m.settings.onboarded || !m.active.length) return null;
  const weeks = m.weeks.slice(-8);
  return (
    <BaseContext.Provider value={base}>
      <Card>
        <div className="grid3">
          <Stat v={<span className="num">{m.thisWeek}</span>} k="Contacts" />
          <Stat v={<span className={`num${m.queue.length ? ' warn-text' : ''}`}>{m.queue.length}</span>} k="Overdue" />
          <Stat v={<span className="num">{m.streak.current}</span>} k="Days clear" />
        </div>
        {m.log.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <BarChart values={weeks.map((w) => w.count)} labels={weeks.map(() => '')} height={60} label="Contacts per week, last 8 weeks" />
          </div>
        )}
      </Card>
      <Card flush>
        <LinkRow to="stats" label="Keeping in touch" />
      </Card>
    </BaseContext.Provider>
  );
}
