import { Plus } from 'lucide-react';
import { longDay } from '../../../core/dates';
import { Card, Empty, Header } from '../../../ui/kit';
import { sections, type State } from '../domain/items';
import type { HomeModel } from '../model';
import { href } from '../router';
import { ItemRow } from './parts';

const TITLES: Record<State, string> = { overdue: 'Overdue', today: 'Today', soon: 'Soon', later: 'Later' };
const ORDER: State[] = ['overdue', 'today', 'soon', 'later'];

/** Module home: everything active, by urgency, with Done / Skip on what's due. */
export function Agenda({ m }: { m: HomeModel }) {
  const s = sections(m.rows);
  const newBtn = (
    <a className="icon-btn" href={href('new')} aria-label="New item">
      <Plus />
    </a>
  );
  return (
    <div className="screen">
      <Header eyebrow={longDay(m.today)} title={m.counts.due ? `${m.counts.due} due` : 'All done'} right={newBtn} />
      {m.rows.length === 0 ? (
        <Card>
          <Empty
            title="Nothing tracked yet"
            text="Add a chore with a rhythm or a date to renew."
            action={<a className="btn primary" href={href('new')}>New item</a>}
          />
        </Card>
      ) : (
        ORDER.filter((k) => s[k].length).map((k) => (
          <div className="s-group" key={k}>
            <div className="hm-cap">
              <span className={`eyebrow${k === 'overdue' ? ' warn-text' : ''}`}>{TITLES[k]}</span>
              <span className="eyebrow num">{s[k].length}</span>
            </div>
            <Card flush>
              {s[k].map((r) => <ItemRow key={r.item.id} row={r} today={m.today} />)}
            </Card>
          </div>
        ))
      )}
    </div>
  );
}
