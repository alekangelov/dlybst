import { BaseContext } from '../../core/router';
import { Card, LinkRow, Stat, fmt1 } from '../../ui/kit';
import type { JournalM } from './model';
import { base } from './router';

/** Journal's block on the Stats tab: streak, mood, entries, and the way into the mood screen. */
export default function JournalStats({ m }: { m: JournalM }) {
  return (
    <BaseContext.Provider value={base}>
      <Card>
        <div className="grid3">
          <Stat v={<span className="num">{m.streak}</span>} k="Streak" />
          <Stat v={<span className="num">{m.mood30 === undefined ? '–' : fmt1(m.mood30)}</span>} k="Mood 30 d" />
          <Stat v={<span className="num">{m.count}</span>} k="Entries" />
        </div>
      </Card>
      <Card flush>
        <LinkRow to="mood" label="Mood" />
        <LinkRow to="entries" label="All entries" value={m.count} />
      </Card>
    </BaseContext.Provider>
  );
}
