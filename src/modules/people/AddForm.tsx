import { useState } from 'react';
import { addDays } from '../../core/dates';
import type { AddProps } from '../../core/module';
import { BaseContext } from '../../core/router';
import { Card, Empty, Segmented } from '../../ui/kit';
import { dueLabel, type PeopleModel } from './domain/derive';
import { KIND_LABEL, matchName } from './domain/people';
import { KINDS } from './domain/types';
import { base, go } from './router';
import { KIND_ICON, quickLog } from './screens/parts';
import './ui/people.css';

/** Log a contact in two taps: person, then call / text / met. */
export default function AddContact({ onDone, m }: AddProps & { m: PeopleModel }) {
  const [picked, setPicked] = useState<string | undefined>();
  const [q, setQ] = useState('');
  const [when, setWhen] = useState<'today' | 'yesterday'>('today');
  const list = m.ordered.filter((s) => !q || matchName(s.person.name, q));

  if (!m.active.length) {
    return (
      <BaseContext.Provider value={base}>
        <Card>
          <Empty title="Nobody to log yet" text="Add the people you want to keep up with." action={<button type="button" className="btn primary block" onClick={() => go('new')}>Add someone</button>} />
        </Card>
      </BaseContext.Provider>
    );
  }

  return (
    <BaseContext.Provider value={base}>
      <div className="stack">
        {m.active.length > 8 && <input className="input text" type="search" placeholder="Search people" aria-label="Search people" value={q} onChange={(e) => setQ(e.target.value)} />}
        <Card flush>
          {list.map((s) => {
            const open = picked === s.person.id;
            return (
              <div key={s.person.id} className={`pp-pick${open ? ' open' : ''}`}>
                <button type="button" className="list-row" aria-expanded={open} onClick={() => setPicked(open ? undefined : s.person.id)}>
                  <span className="grow pp-name">{s.person.name}</span>
                  <span className={`small num ${s.overdue ? 'warn-text' : 'muted'}`}>{dueLabel(s)}</span>
                </button>
                {open && (
                  <div className="pp-pick-kinds">
                    {KINDS.map((k) => {
                      const Icon = KIND_ICON[k];
                      return (
                        <button
                          key={k}
                          type="button"
                          className="btn secondary sm"
                          onClick={async () => {
                            await quickLog(s.person, k, when === 'today' ? m.today : addDays(m.today, -1));
                            onDone();
                          }}
                        >
                          <Icon size={18} aria-hidden="true" />
                          {KIND_LABEL[k]}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
          {!list.length && <div className="s-pad"><Empty title="No match" /></div>}
        </Card>
        <Segmented label="When" value={when} onChange={setWhen} options={[{ value: 'today', label: 'Today' }, { value: 'yesterday', label: 'Yesterday' }]} />
      </div>
    </BaseContext.Provider>
  );
}
