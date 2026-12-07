import { Cake, Plus } from 'lucide-react';
import { Avatar } from '../../../ui/Avatar';
import { Card, Empty, Header } from '../../../ui/kit';
import { dueLabel, type PeopleModel } from '../domain/derive';
import { cadenceLabel, daysLabel, inDaysLabel } from '../domain/people';
import { go, href } from '../router';
import { KindButtons } from './parts';

/** Module home: overdue queue with one-tap logging, birthdays, everyone else by next due. */
export function Home({ m }: { m: PeopleModel }) {
  const n = m.queue.length;
  if (!m.active.length) {
    return (
      <div className="screen">
        <Header eyebrow="People" title="Stay in touch" />
        <Card>
          <Empty title="Nobody yet" text="Add the people you don’t want to drift from, and how often you’d like to be in touch." action={<button type="button" className="btn primary block" onClick={() => go('new')}>Add someone</button>} />
        </Card>
      </div>
    );
  }
  return (
    <div className="screen">
      <Header
        eyebrow={n ? `${n} to reach out to` : 'All caught up'}
        title="People"
        right={<button type="button" className="icon-btn" aria-label="Add person" onClick={() => go('new')}><Plus /></button>}
      />

      {n > 0 && (
        <section className="stack" aria-label="Overdue">
          <div className="eyebrow s-cap">Overdue</div>
          <Card flush>
            {m.queue.map((s) => (
              <div key={s.person.id} className="list-row pp-qrow">
                <a className="grow pp-who pp-with" href={href(`person/${s.person.id}`)}>
                  <Avatar name={s.person.name} progress={1} warn={s.long} />
                  <span className="pp-who">
                  <span className="pp-name">{s.person.name}</span>
                  <span className={`small num ${s.long ? 'warn-text' : 'muted'}`}>
                    {daysLabel(s.since)} · {cadenceLabel(s.person.cadenceDays)}
                  </span>
                  </span>
                </a>
                <KindButtons person={s.person} />
              </div>
            ))}
          </Card>
        </section>
      )}

      {m.birthdays.length > 0 && (
        <section className="stack" aria-label="Birthdays">
          <div className="eyebrow s-cap">Birthdays</div>
          <Card flush>
            {m.birthdays.map((b) => (
              <a key={b.person.id} className="list-row" href={href(`person/${b.person.id}`)}>
                <span className="pp-bday"><Avatar name={b.person.name} /><Cake aria-hidden="true" /></span>
                <span className="grow pp-who">
                  <span className="pp-name">{b.person.name}</span>
                  <span className="small muted">
                    {[b.turns !== undefined ? `turns ${b.turns}` : '', b.person.gifts.length ? `${b.person.gifts.length} gift idea${b.person.gifts.length === 1 ? '' : 's'}` : 'no gift ideas yet'].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className={`small num ${b.inDays === 0 ? '' : 'muted'}`}>{inDaysLabel(b.inDays)}</span>
              </a>
            ))}
          </Card>
        </section>
      )}

      {m.rest.length > 0 && (
        <section className="stack" aria-label="Everyone else">
          <div className="eyebrow s-cap">{n ? 'Everyone else' : 'Coming up'}</div>
          <Card flush>
            {m.rest.map((s) => (
              <a key={s.person.id} className="list-row" href={href(`person/${s.person.id}`)}>
                <Avatar name={s.person.name} progress={s.since / Math.max(1, s.person.cadenceDays)} />
                <span className="grow pp-who">
                  <span className="pp-name">{s.person.name}</span>
                  <span className="small muted">{s.last ? inDaysLabel(-s.since) : 'not yet'} · {cadenceLabel(s.person.cadenceDays)}</span>
                </span>
                <span className="small muted num">{dueLabel(s)}</span>
              </a>
            ))}
          </Card>
        </section>
      )}
    </div>
  );
}
