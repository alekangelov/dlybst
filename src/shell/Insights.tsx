import { Lightbulb, X } from 'lucide-react';
import { useMemo } from 'react';
import { addDays, daysBetween, weekStart } from '../core/dates';
import type { AppSettings } from '../core/db';
import { Card } from '../ui/kit';
import { findInsights, MIN_DAYS, weeklyPick, type Insight, type Source } from '../insights/engine';
import { updateApp, type Live } from './state';

/** Window the comparisons look at. */
const WINDOW = 120;

export function useInsights(live: Live[], today: string): Insight[] {
  return useMemo(() => {
    const from = addDays(today, -WINDOW);
    const sources: Source[] = live
      .filter((l) => l.def.metrics && l.def.daily)
      .map((l) => ({ module: l.def.id, metrics: l.def.metrics!(l.m), daily: l.def.daily!(l.m, from, today) }));
    return findInsights(sources);
  }, [live, today]);
}

function InsightRow({ i }: { i: Insight }) {
  return (
    <div className="insight">
      <Lightbulb aria-hidden="true" />
      <div className="grow">
        <div className="insight-t">{i.text}</div>
        <div className="small muted insight-n num">n = {i.n} days · a pattern, not a cause</div>
      </div>
    </div>
  );
}

/** Best cross-module insight, surfaced on Today for the week (dismissible until next week). */
export function WeeklyInsight({ live, today, s }: { live: Live[]; today: string; s: AppSettings }) {
  const all = useInsights(live, today);
  const week = weekStart(today);
  const pick = weeklyPick(all, Math.floor(daysBetween('2024-01-01', week) / 7));
  if (!pick || s.insightDismissed === week) return null;
  return (
    <Card className="insight-card">
      <div className="between">
        <div className="eyebrow">This week’s pattern</div>
        <button type="button" className="icon-btn plain" aria-label="Hide until next week" onClick={() => void updateApp({ insightDismissed: week })}>
          <X />
        </button>
      </div>
      <InsightRow i={pick} />
    </Card>
  );
}

/** All insights with enough data (Stats → Overview). */
export function InsightsList({ live, today }: { live: Live[]; today: string }) {
  const all = useInsights(live, today);
  return (
    <section className="stack">
      <div className="eyebrow">Insights</div>
      <Card>
        {all.length ? (
          <div className="stack" style={{ gap: 16 }}>
            {all.map((i) => <InsightRow key={i.key} i={i} />)}
          </div>
        ) : (
          <div className="empty">
            <div className="h3">Patterns show up here</div>
            <div className="small">
              With {MIN_DAYS}+ days logged in two modules (say sleep and money), dlybst compares your days and shows clear differences, like how much you spend after short nights.
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}
