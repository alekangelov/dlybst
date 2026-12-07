import { BaseContext } from '../../core/router';
import { Card, LinkRow, Stat } from '../../ui/kit';
import type { HomeM } from './index';
import { base } from './router';

const pct = (r?: number) => (r === undefined ? '–' : `${Math.round(r * 100)}%`);

/** Home's block on the Stats tab. */
export default function HomeStats({ m }: { m: HomeM }) {
  return (
    <BaseContext.Provider value={base}>
      <Card>
        <div className="grid3">
          <Stat v={<span className="num">{m.week.score}</span>} k="Week score" />
          <Stat v={<span className="num">{pct(m.onTime.rate)}</span>} k="On time" />
          <Stat v={<span className="num">{m.streak}</span>} k="Days clear" />
        </div>
      </Card>
      <Card flush>
        <LinkRow to="stats" label="Chores and admin" value={m.week.label} />
      </Card>
    </BaseContext.Provider>
  );
}
