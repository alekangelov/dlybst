import { Card, Header, NumInput } from '../../../ui/kit';
import { fmtClock, fmtDur } from '../domain/time';
import type { SleepM } from '../model';
import { repo } from '../store';
import '../../../ui/settings.css';

/** Target sleep and time to fall asleep. */
export function Settings({ m }: { m: SleepM }) {
  const { settings: st, s } = m;
  return (
    <div className="screen">
      <Header title="Settings" />
      <div className="s-group">
        <div className="eyebrow s-cap">Target</div>
        <Card flush>
          <div className="list-row s-row">
            <div className="grow">
              <div>Sleep target</div>
              <div className="s-sub">Per night</div>
            </div>
            <span className="s-num">
              <NumInput
                label="Sleep target in hours"
                decimal
                value={Math.round((st.targetMin / 60) * 100) / 100}
                onCommit={(v) => v !== undefined && v >= 4 && v <= 12 && void repo.updateSettings({ targetMin: Math.round(v * 60) })}
              />
              <span className="s-unit">h</span>
            </span>
          </div>
          <div className="list-row s-row">
            <div className="grow">
              <div>Time to fall asleep</div>
              <div className="s-sub">Added before tonight’s bedtime</div>
            </div>
            <span className="s-num">
              <NumInput label="Minutes to fall asleep" value={st.latencyMin} onCommit={(v) => v !== undefined && v >= 0 && v <= 120 && void repo.updateSettings({ latencyMin: Math.round(v) })} />
              <span className="s-unit">min</span>
            </span>
          </div>
        </Card>
        <div className="s-foot">
          With your usual {fmtClock(s.usual.wake)} wake-up, that means bed by {fmtClock(s.bedBy)} for {fmtDur(st.targetMin)}. A night counts as on target within 15 min of it.
        </div>
      </div>
    </div>
  );
}
