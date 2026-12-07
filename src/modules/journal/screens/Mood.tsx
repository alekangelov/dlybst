import { useMemo } from 'react';
import { DOW_SHORT, fmtDay } from '../../../core/dates';
import { BarChart } from '../../../ui/charts';
import { Heatmap, heatWeeks } from '../../../ui/Heatmap';
import { Card, Empty, fmt1, Header, PaceBar, Stat } from '../../../ui/kit';
import { bestWeekday, moodByWeekday, moodCells, tagStats } from '../domain/stats';
import { MOOD_LABELS } from '../domain/text';
import type { JournalM } from '../model';
import { Group } from './parts';

const avgText = (v: number | undefined) => (v === undefined ? '–' : fmt1(v));

/** Mood calendar (same heatmap as money), mood by weekday and per tag. */
export function Mood({ m }: { m: JournalM }) {
  const cells = useMemo(() => moodCells(m.byDate, heatWeeks(m.today, 17)), [m.byDate, m.today]);
  const week = useMemo(() => moodByWeekday(m.entries), [m.entries]);
  const tags = useMemo(() => tagStats(m.entries), [m.entries]);
  const rated = week.reduce((n, w) => n + w.n, 0);
  const best = bestWeekday(week);

  return (
    <div className="screen">
      <Header eyebrow="Journal" title="Mood" />

      <Card>
        <div className="grid3">
          <Stat v={<span className="num">{avgText(m.mood7)}</span>} k="7 days" />
          <Stat v={<span className="num">{avgText(m.mood30)}</span>} k="30 days" />
          <Stat v={<span className="num">{best === undefined ? '–' : DOW_SHORT[best]}</span>} k="Best day" />
        </div>
      </Card>

      <Card>
        <div className="card-title">
          <div className="eyebrow">Last 17 weeks</div>
        </div>
        <Heatmap
          cells={cells.map((w) =>
            w.map((c) => ({
              date: c.date,
              level: c.level,
              mark: c.mark,
              title: `${fmtDay(c.date)}${c.mood ? ` · ${MOOD_LABELS[c.mood]}` : c.written ? ' · written' : ''}`,
            })),
          )}
          today={m.today}
          legend={['Low', 'Great']}
          label="Calendar heatmap of daily mood for the last 17 weeks"
        />
        <div className="small muted" style={{ marginTop: 10 }}>
          Brighter is a better day. Rough and Low share the dimmest shade; outlined days have a line but no mood.
        </div>
      </Card>

      <Card>
        <div className="card-title">
          <div className="eyebrow">By weekday</div>
          {rated > 0 && <span className="small muted num">{rated} days</span>}
        </div>
        {rated ? (
          <BarChart
            values={week.map((w) => w.avg ?? 0)}
            labels={DOW_SHORT.map((d) => d.slice(0, 1))}
            annotations={week.map((w) => (w.avg === undefined ? '' : fmt1(w.avg)))}
            highlight={best}
            label={`Average mood by weekday${best === undefined ? '' : `. Best: ${DOW_SHORT[best]}`}`}
          />
        ) : (
          <Empty title="No moods yet" text="Tap a mood when you write and this fills in." />
        )}
      </Card>

      {tags.length > 0 && (
        <Group title="By tag" footer="Average mood on days with each tag (1 to 5).">
          {tags.map((t, i) => (
            <div key={t.tag} className="list-row jr-tagrow">
              <div className="grow">
                <div className="between">
                  <span>#{t.tag}</span>
                  <span className="small muted num">
                    {t.count}× · {avgText(t.mood)}
                  </span>
                </div>
                <PaceBar value={(t.mood ?? 0) / 5} label={`#${t.tag} average mood ${avgText(t.mood)} of 5`} delay={i * 40} />
              </div>
            </div>
          ))}
        </Group>
      )}
    </div>
  );
}
