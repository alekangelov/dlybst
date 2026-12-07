import { useState } from 'react';
import { Card, Chips, Header } from '../../../ui/kit';
import { fmtClock } from '../domain/time';
import { DEFAULT_SETTINGS } from '../domain/types';
import { repo } from '../store';

const TARGETS = ['420', '450', '480', '510', '540'] as const;
type Target = (typeof TARGETS)[number];
const LATENCY = ['5', '15', '30'] as const;
type Latency = (typeof LATENCY)[number];

/** One-step setup: how much sleep you aim for. Skippable (keeps 8 h). */
export function Setup() {
  const [target, setTarget] = useState<Target>(String(DEFAULT_SETTINGS.targetMin) as Target);
  const [lat, setLat] = useState<Latency>(String(DEFAULT_SETTINGS.latencyMin) as Latency);
  const bedBy = 7 * 60 - Number(target) - Number(lat);
  return (
    <div className="screen">
      <Header eyebrow="Set up" title="How much sleep do you need?" />
      <Card>
        <div className="stack">
          <div className="field">
            <span>Sleep target</span>
            <Chips label="Sleep target" value={target} onChange={setTarget} options={TARGETS.map((v) => ({ value: v, label: `${Number(v) / 60} h` }))} />
          </div>
          <div className="field">
            <span>Time to fall asleep</span>
            <Chips label="Time to fall asleep" value={lat} onChange={setLat} options={LATENCY.map((v) => ({ value: v, label: `${v} min` }))} />
          </div>
          <div className="small muted">Waking at 07:00, that’s bed by {fmtClock(bedBy)}. Change it any time in Settings.</div>
        </div>
      </Card>
      <button type="button" className="btn primary block" onClick={() => void repo.finishSetup({ targetMin: Number(target), latencyMin: Number(lat) })}>
        Start
      </button>
      <button type="button" className="btn ghost block" onClick={() => void repo.finishSetup()}>
        Skip
      </button>
    </div>
  );
}
