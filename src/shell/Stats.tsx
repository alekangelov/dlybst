import { Suspense } from 'react';
import { addDays, eachDay, fmtDay, weekStart } from '../core/dates';
import { DayDot } from '../ui/DayRing';
import { combinedScore, fullDays, ringStreak, scoreWord } from '../core/day';
import type { AppMilestone } from '../core/module';
import { Card, CountUp, Header, PaceBar, Segmented, Stat } from '../ui/kit';
import type { ShellProps } from './App';
import { InsightsList } from './Insights';

type Tab = 'overview' | 'trophies';

export function Stats(props: ShellProps & { path: string[] }) {
  const tab: Tab = props.path[0] === 'trophies' ? 'trophies' : 'overview';
  return (
    <div className="screen">
      <Header eyebrow="How it's going" title="Stats" />
      <Segmented
        label="Section"
        value={tab}
        onChange={(v) => location.replace(`#/stats${v === 'overview' ? '' : `/${v}`}`)}
        options={[
          { value: 'overview', label: 'Overview' },
          { value: 'trophies', label: 'Trophies' },
        ]}
      />
      {tab === 'overview' ? <Overview {...props} /> : <Trophies {...props} />}
    </div>
  );
}

function Overview({ s, live, today }: ShellProps) {
  const scores = live.map((l) => ({ l, w: l.def.weekScore?.(l.m) })).filter((x) => x.w);
  const week = combinedScore(scores.map((x) => x.w!.score));
  // Up to 6 weeks of day rings, Monday first, starting at the first tracked week (no rows of empty rings).
  const first = Object.keys(s.ringHistory).sort()[0] ?? today;
  const earliest = addDays(weekStart(today), -35);
  const start = first > earliest ? weekStart(first) : earliest;
  const weeks = Math.round((Date.parse(addDays(weekStart(today), 7)) - Date.parse(start)) / (7 * 864e5));
  const days = eachDay(start, addDays(weekStart(today), 6));
  return (
    <>
      <Card>
        <div className="eyebrow">This week</div>
        <div className="between" style={{ alignItems: 'flex-end' }}>
          <div className="big-num num">{week !== undefined ? <CountUp value={week} /> : '–'}</div>
          <div className="small muted">{week !== undefined ? scoreWord(week) : 'Log a few days'}</div>
        </div>
        {scores.map(({ l, w }) => (
          <div key={l.def.id} className="score-line">
            <div className="between small">
              <span className="score-name"><l.def.icon aria-hidden="true" />{l.def.name}</span>
              <span className="muted num">{w!.score} · {w!.label}</span>
            </div>
            <PaceBar value={w!.score / 100} label={`${l.def.name} week score`} />
          </div>
        ))}
      </Card>

      <Card>
        <div className="between">
          <div className="eyebrow">Day ring</div>
          <div className="small muted">{weeks === 1 ? 'this week' : `last ${weeks} weeks`}</div>
        </div>
        <div className="ringcal" role="img" aria-label="Day ring history">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <span key={`h${i}`} className="dow">{d}</span>
          ))}
          {days.map((d) => (
            <DayDot key={d} value={d > today ? undefined : s.ringHistory[d]} today={d === today} future={d > today} title={`${fmtDay(d)}${s.ringHistory[d] !== undefined ? ` · ${Math.round(s.ringHistory[d]! * 100)}%` : ''}`} />
          ))}
        </div>
        <div className="grid3" style={{ marginTop: 14 }}>
          <Stat v={ringStreak(s.ringHistory, today)} k="Streak" />
          <Stat v={fullDays(s.ringHistory)} k="Full days" />
          <Stat v={Object.keys(s.ringHistory).length} k="Days tracked" />
        </div>
      </Card>

      <InsightsList live={live} today={today} />

      {live.map(({ def, m }) => {
        const S = def.Stats;
        if (!S) return null;
        return (
          <section key={def.id} className="stack">
            <div className="eyebrow">{def.name}</div>
            <Suspense fallback={null}>
              <S m={m} />
            </Suspense>
          </section>
        );
      })}
    </>
  );
}

function Trophies({ live }: ShellProps) {
  const all: AppMilestone[] = live.flatMap((l) => l.def.milestones?.(l.m) ?? []);
  const unlocked = all.filter((x) => x.unlocked).length;
  return (
    <>
      <Card>
        <div className="eyebrow">Unlocked</div>
        <div className="big-num num">
          <CountUp value={unlocked} /> <span className="hero-u">/ {all.length}</span>
        </div>
        <PaceBar value={all.length ? unlocked / all.length : 0} label="Trophies unlocked" />
      </Card>
      {live.map(({ def, m }) => {
        const ms = (def.milestones?.(m) ?? []).slice().sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || b.progress - a.progress);
        if (!ms.length) return null;
        const Icon = def.icon;
        return (
          <section key={def.id} className="stack">
            <div className="eyebrow">{def.name}</div>
            <Card flush>
              {ms.map((x) => (
                <div key={x.id} className={`list-row atrophy${x.unlocked ? ' on' : ''}`}>
                  <span className="atrophy-ic" aria-hidden="true"><Icon /></span>
                  <span className="grow">
                    <span className="atrophy-t">{x.title}</span>
                    <span className="small muted atrophy-d">{x.detail}</span>
                    {!x.unlocked && <PaceBar value={x.progress} label={`${x.title} progress`} />}
                  </span>
                  <span className="small muted num">{x.unlocked ? 'Done' : `${Math.round(x.progress * 100)}%`}</span>
                </div>
              ))}
            </Card>
          </section>
        );
      })}
    </>
  );
}
