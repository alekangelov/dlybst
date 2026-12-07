import { Settings as Gear, ShieldCheck } from 'lucide-react';
import { longDay } from '../core/dates';
import { combinedScore, orderCards, ringStreak, scoreWord } from '../core/day';
import { backupDue, daysSinceBackup } from '../core/backup';
import type { ModuleId } from '../core/module';
import { href } from '../core/router';
import { DayRing } from '../ui/DayRing';
import { Card, Header } from '../ui/kit';
import type { ShellProps } from './App';
import { WeeklyInsight } from './Insights';

function greeting(d: Date) {
  const h = d.getHours();
  return h < 5 ? 'Late one' : h < 12 ? 'Morning' : h < 18 ? 'Afternoon' : 'Evening';
}

export function Today({ s, live, today }: ShellProps) {
  const eyebrow = longDay(today);
  const byId = new Map(live.map((l) => [l.def.id, l]));
  const order = orderCards(
    live.map((l) => l.def.id),
    s.pinned,
    (id: ModuleId) => {
      const l = byId.get(id);
      return l?.def.urgency?.(l.m) ?? 0;
    },
  );
  const byModule = live.map((l) => ({ def: l.def, todos: l.def.todo?.(l.m) ?? [] })).filter((x) => x.todos.length);
  const todos = byModule.flatMap((x) => x.todos);
  const doneBy = byModule.map((x) => ({ def: x.def, ok: x.todos.every((t) => t.done) }));
  const done = todos.filter((t) => t.done).length;
  const next = todos.find((t) => !t.done);
  const week = combinedScore(live.map((l) => l.def.weekScore?.(l.m)?.score));
  const streak = ringStreak(s.ringHistory, today);
  const hasData = live.some((l) => !(l.def.needsSetup?.(l.m) ?? false));
  const since = daysSinceBackup(s.lastBackupAt);

  return (
    <div className="screen">
      <Header
        eyebrow={eyebrow}
        title={greeting(new Date())}
        right={
          <a className="icon-btn" href={href('settings')} aria-label="Settings">
            <Gear />
          </a>
        }
      />

      {todos.length > 0 && (
        <Card className="dayring">
          <DayRing parts={todos.map((t) => t.done)} label={`${done} of ${todos.length} done today`}>
            <div className="dring-v num">
              {done}
              <span>/{todos.length}</span>
            </div>
          </DayRing>
          <div className="grow dayring-txt">
            <div className="eyebrow">{done === todos.length ? 'Your day' : 'Next'}</div>
            <div className="dayring-next">{done === todos.length ? 'All done. Nice.' : next?.label}</div>
            <div className="dayring-mods" aria-label="By module">
              {doneBy.map(({ def, ok }) => {
                const Icon = def.icon;
                return (
                  <span key={def.id} className={`dayring-mod${ok ? ' on' : ''}`} title={`${def.name}: ${ok ? 'done' : 'to do'}`}>
                    <Icon aria-hidden="true" />
                  </span>
                );
              })}
            </div>
            <div className="small muted">
              {week !== undefined ? <>Week <b className="num">{week}</b> · {scoreWord(week)}</> : 'Week score builds as you log'}
              {streak > 1 && <> · {streak}-day streak</>}
            </div>
          </div>
        </Card>
      )}

      {order.map((id) => {
        const l = byId.get(id)!;
        const C = l.def.Card;
        return <C key={id} m={l.m} />;
      })}

      <WeeklyInsight live={live} today={today} s={s} />

      {backupDue(s.lastBackupAt, hasData) && (
        <a className="card callout" href={href('settings/data')} style={{ display: 'flex' }}>
          <ShieldCheck aria-hidden="true" />
          <div className="grow">
            <div className="h3">Back up your data</div>
            <div className="small muted">{since === undefined ? 'Everything lives on this phone. Save a copy.' : `Last backup ${since} days ago.`}</div>
          </div>
        </a>
      )}
      {!live.length && (
        <Card>
          <div className="h3">No modules on</div>
          <a className="btn primary" style={{ marginTop: 12 }} href={href('settings')}>Pick modules</a>
        </Card>
      )}
    </div>
  );
}
