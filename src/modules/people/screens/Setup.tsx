import { useState } from 'react';
import { Card, Header } from '../../../ui/kit';
import { repo } from '../store';
import { CadencePicker } from './parts';

interface Row {
  name: string;
  cadenceDays: number;
}

const HINTS = ['Mom', 'A close friend', 'Grandma'];

/** First run: add up to three people (name + how often). Skippable. */
export function Setup() {
  const [rows, setRows] = useState<Row[]>([{ name: '', cadenceDays: 7 }, { name: '', cadenceDays: 14 }, { name: '', cadenceDays: 30 }]);
  const [saving, setSaving] = useState(false);
  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const any = rows.some((r) => r.name.trim());
  const finish = async (save: boolean) => {
    setSaving(true);
    await repo.completeSetup(save ? rows : []);
  };
  return (
    <div className="screen">
      <Header eyebrow="People" title="Who do you want to keep up with?" />
      <div className="small muted">Pick how often you’d like to be in touch. The ones you’re drifting from rise to the top.</div>
      {rows.map((r, i) => (
        <Card key={i}>
          <div className="stack" style={{ gap: 12 }}>
            <input className="input text" value={r.name} placeholder={HINTS[i]} autoComplete="off" aria-label={`Person ${i + 1}`} onChange={(e) => set(i, { name: e.target.value })} />
            <CadencePicker value={r.cadenceDays} onChange={(d) => set(i, { cadenceDays: d })} />
          </div>
        </Card>
      ))}
      <div className="stack" style={{ gap: 6 }}>
        <button type="button" className="btn primary block" disabled={!any || saving} onClick={() => void finish(true)}>
          Start
        </button>
        <button type="button" className="btn ghost block" disabled={saving} onClick={() => void finish(false)}>
          Skip for now
        </button>
      </div>
    </div>
  );
}
