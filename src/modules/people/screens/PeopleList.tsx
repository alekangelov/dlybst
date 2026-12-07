import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Avatar } from '../../../ui/Avatar';
import { Card, Empty, Header, LinkRow } from '../../../ui/kit';
import { dueLabel, type PeopleModel } from '../domain/derive';
import { cadenceLabel, matchName } from '../domain/people';
import { go, href } from '../router';

/** Everyone, by name; archived at the end. */
export function PeopleList({ m }: { m: PeopleModel }) {
  const [q, setQ] = useState('');
  const shown = m.people.filter((p) => !q || matchName(p.name, q));
  const active = shown.filter((p) => !p.archived);
  const archived = shown.filter((p) => p.archived);
  return (
    <div className="screen">
      <Header
        eyebrow={`${m.active.length} ${m.active.length === 1 ? 'person' : 'people'}`}
        title="People"
        right={<button type="button" className="icon-btn" aria-label="Add person" onClick={() => go('new')}><Plus /></button>}
      />
      {m.people.length > 8 && <input className="input text" type="search" placeholder="Search" aria-label="Search people" value={q} onChange={(e) => setQ(e.target.value)} />}
      {m.people.length === 0 && (
        <Card>
          <Empty title="Nobody yet" action={<button type="button" className="btn primary block" onClick={() => go('new')}>Add someone</button>} />
        </Card>
      )}
      {active.length > 0 && (
        <Card flush>
          {active.map((p) => {
            const s = m.status.get(p.id);
            return (
              <a key={p.id} className="list-row" href={href(`person/${p.id}`)}>
                <Avatar name={p.name} {...(s ? { progress: s.since / Math.max(1, p.cadenceDays), warn: s.long } : {})} />
                <span className="grow pp-who">
                  <span className="pp-name">{p.name}</span>
                  <span className="small muted">{cadenceLabel(p.cadenceDays)}</span>
                </span>
                {s && <span className={`small num ${s.overdue ? 'warn-text' : 'muted'}`}>{dueLabel(s)}</span>}
              </a>
            );
          })}
        </Card>
      )}
      {archived.length > 0 && (
        <section className="stack">
          <div className="eyebrow s-cap">Archived</div>
          <Card flush>
            {archived.map((p) => (
              <a key={p.id} className="list-row" href={href(`person/${p.id}`)}>
                <span className="grow pp-name muted">{p.name}</span>
              </a>
            ))}
          </Card>
        </section>
      )}
      {q && !shown.length && <Empty title="No match" />}
      <Card flush>
        <LinkRow to="settings" label="Birthday reminders" value={`${m.settings.birthdayLeadDays} days ahead`} />
      </Card>
    </div>
  );
}
