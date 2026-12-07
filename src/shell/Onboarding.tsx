import { useState } from 'react';
import type { AppSettings } from '../core/db';
import type { ModuleId } from '../core/module';
import { Ring } from '../ui/charts';
import { Card, Toggle } from '../ui/kit';
import { MODULES } from '../modules';
import { updateApp } from './state';

/** First run: what dlybst is, then which modules to turn on. Each module runs its own short setup when first opened. */
export function Onboarding(_: { s: AppSettings }) {
  const [step, setStep] = useState<'welcome' | 'modules'>('welcome');
  const [on, setOn] = useState<Set<ModuleId>>(() => new Set(MODULES.map((m) => m.id)));
  const finish = async () => {
    const enabled = MODULES.map((m) => m.id).filter((id) => on.has(id));
    await updateApp({ enabled, onboarded: true });
    location.hash = '#/';
  };
  return (
    <div className="onb">
      {step === 'welcome' ? (
        <div className="onb-welcome" key="welcome">
          <div aria-hidden="true"><Ring value={0.72} size={64} stroke={7} label="" /></div>
          <h1 className="onb-wordmark">dlybst</h1>
          <p className="onb-lede">Money, training, sleep, people, home and a line a day. One look each morning. Everything stays on your phone.</p>
          <div className="onb-actions">
            <button type="button" className="btn primary block" onClick={() => setStep('modules')}>Get started</button>
          </div>
        </div>
      ) : (
        <div className="onb-body" key="modules">
          <h1 className="onb-title">What do you want to track?</h1>
          <p className="onb-sub">Each one adds a card to Today. Change it any time in Settings.</p>
          <Card flush>
            {MODULES.map((m) => {
              const Icon = m.icon;
              return (
                <label key={m.id} className="list-row mod-row">
                  <span className="mod-ic" aria-hidden="true"><Icon /></span>
                  <span className="grow">
                    <span className="mod-name">{m.name}</span>
                    <span className="small muted mod-blurb">{m.blurb}</span>
                  </span>
                  <Toggle
                    checked={on.has(m.id)}
                    label={m.name}
                    onChange={(v) =>
                      setOn((cur) => {
                        const n = new Set(cur);
                        if (v) n.add(m.id);
                        else n.delete(m.id);
                        return n;
                      })
                    }
                  />
                </label>
              );
            })}
          </Card>
          <div className="onb-actions">
            <button type="button" className="btn primary block" disabled={!on.size} onClick={finish}>
              {on.size ? `Start with ${on.size} ${on.size === 1 ? 'module' : 'modules'}` : 'Pick at least one'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
