import { ChevronLeft } from 'lucide-react';
import { useState } from 'react';
import type { ISODate } from '../../../core/dates';
import { isISODate } from '../../../core/dates';
import { href as coreHref } from '../../../core/router';
import { Card } from '../../../ui/kit';
import { cadenceLabel } from '../domain/items';
import { defaultDate, PRESETS, presetDraft } from '../domain/presets';
import type { HomeModel } from '../model';
import { repo } from '../store';
import { ItemIcon } from '../ui/icons';

/** Two short steps: pick what to track, then when each is next due. Skippable. */
export function Setup({ m }: { m: HomeModel }) {
  const [step, setStep] = useState<'pick' | 'dates'>('pick');
  const [picked, setPicked] = useState<string[]>(['plants', 'sheets', 'filter']);
  const [dates, setDates] = useState<Record<string, ISODate>>({});
  const [saving, setSaving] = useState(false);
  const chosen = PRESETS.filter((p) => picked.includes(p.id));
  const toggle = (id: string) => setPicked((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  const dateOf = (id: string) => dates[id] ?? defaultDate(PRESETS.find((p) => p.id === id)!, m.today);

  const finish = async () => {
    setSaving(true);
    try {
      await repo.completeSetup(chosen.map((p) => presetDraft(p, m.today, dateOf(p.id))));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="screen">
      <div className="onb-top">
        {step === 'dates' ? (
          <button type="button" className="back" onClick={() => setStep('pick')} style={{ background: 'none', border: 0 }}>
            <ChevronLeft size={20} />
            Back
          </button>
        ) : (
          <a className="back" href={coreHref('life')}>
            <ChevronLeft size={20} />
            Life
          </a>
        )}
        <div className="onb-dots" aria-label={`Step ${step === 'pick' ? 1 : 2} of 2`}>
          <i className="on" />
          <i className={step === 'dates' ? 'on' : ''} />
        </div>
      </div>

      {step === 'pick' ? (
        <div className="onb-body" key="pick">
          <h1 className="onb-title">What needs doing now and then?</h1>
          <p className="onb-sub">Pick a few. You can add your own and change any of them later.</p>
          <div className="s-chips" role="group" aria-label="Presets">
            {PRESETS.map((p) => (
              <button key={p.id} type="button" className="chip chip-btn" aria-pressed={picked.includes(p.id)} onClick={() => toggle(p.id)}>
                {p.name}
              </button>
            ))}
          </div>
          <div className="onb-actions">
            <button type="button" className="btn primary block" disabled={!chosen.length} onClick={() => setStep('dates')}>
              Next
            </button>
            <button type="button" className="btn ghost block" onClick={() => void repo.setOnboarded()}>Skip for now</button>
            {m.items.length === 0 && m.log.length === 0 && (
              <button type="button" className="btn ghost block small" onClick={() => void repo.loadDemo()}>Look around with demo data</button>
            )}
          </div>
        </div>
      ) : (
        <div className="onb-body" key="dates">
          <h1 className="onb-title">When is each one next due?</h1>
          <p className="onb-sub">A guess is fine. Expiry dates are on the document.</p>
          <Card flush>
            {chosen.map((p) => (
              <div className="list-row s-row" key={p.id}>
                <ItemIcon item={p} />
                <div className="grow">
                  <div className="hm-name">{p.name}</div>
                  <div className="hm-sub">{cadenceLabel(p)}</div>
                </div>
                <input
                  className="input hm-date"
                  type="date"
                  aria-label={`${p.name} next due`}
                  value={dateOf(p.id)}
                  onChange={(e) => isISODate(e.target.value) && setDates((d) => ({ ...d, [p.id]: e.target.value }))}
                />
              </div>
            ))}
          </Card>
          <div className="onb-actions">
            <button type="button" className="btn primary block" disabled={saving} onClick={() => void finish()}>
              Start tracking
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
