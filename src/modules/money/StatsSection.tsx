import { Card, LinkRow, Stat } from '../../ui/kit';
import { BaseContext } from '../../core/router';
import type { MoneyM } from './index';
import { base } from './router';
import { Amount } from './ui/kit';

/** Money's block on the Stats tab: the week and the streaks, with a way into the full stats. */
export default function MoneyStats({ m: { m, g } }: { m: MoneyM }) {
  return (
    <BaseContext.Provider value={base}>
      <Card>
        <div className="grid3">
          <Stat v={<span className="num">{g.week.score}</span>} k="Week score" />
          <Stat v={<span className="num">{g.logStreak}</span>} k="Log streak" />
          <Stat v={<Amount c={m.netWorth.net} currency={m.currency} whole="auto" />} k="Net worth" />
        </div>
      </Card>
      <Card flush>
        <LinkRow to="stats" label="Spending and savings" />
        <LinkRow to="stats/categories" label="Categories" />
        <LinkRow to="stats/recurring" label="Recurring" />
      </Card>
    </BaseContext.Provider>
  );
}
