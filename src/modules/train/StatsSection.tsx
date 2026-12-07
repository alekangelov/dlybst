import { BaseContext } from '../../core/router';
import { Card, LinkRow, Stat } from '../../ui/kit';
import type { TrainM } from './index';
import { base } from './router';

/** Train's block on the Stats tab. */
export default function TrainStats({ m: { o, g } }: { m: TrainM }) {
  return (
    <BaseContext.Provider value={base}>
      <Card>
        <div className="grid3">
          <Stat v={<span className="num">{g.week.score}</span>} k="Week score" />
          <Stat v={<span className="num">{g.streak.current}</span>} k="Week streak" />
          <Stat v={<span className="num">{o.week.lifts}</span>} k="Lifts this week" />
        </div>
      </Card>
      <Card flush>
        <LinkRow to="progress" label="Strength, body and rides" />
      </Card>
    </BaseContext.Provider>
  );
}
