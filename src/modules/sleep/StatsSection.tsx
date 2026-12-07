import { BaseContext } from '../../core/router';
import { Card, LinkRow, Stat } from '../../ui/kit';
import { fmtDur } from './domain/time';
import type { SleepM } from './model';
import { base } from './router';

/** Sleep's block on the Stats tab. */
export default function SleepStats({ m: { s } }: { m: SleepM }) {
  return (
    <BaseContext.Provider value={base}>
      <Card>
        <div className="grid3">
          <Stat v={s.avg7 !== undefined ? fmtDur(s.avg7) : '–'} k="Avg 7 nights" />
          <Stat v={s.debt > 0 ? fmtDur(s.debt) : 'None'} k="Sleep debt" />
          <Stat v={s.sigma !== undefined ? `±${fmtDur(s.sigma)}` : '–'} k="Consistency" />
        </div>
      </Card>
      <Card flush>
        <LinkRow to="stats" label="Duration and rhythm" />
        <LinkRow to="history" label="Nights" value={s.total} />
      </Card>
    </BaseContext.Provider>
  );
}
