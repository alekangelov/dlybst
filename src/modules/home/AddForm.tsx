import type { AddProps } from '../../core/module';
import { BaseContext } from '../../core/router';
import { Card, Empty } from '../../ui/kit';
import { isDue } from './domain/items';
import type { HomeM } from './index';
import { base, href } from './router';
import { ItemRow } from './screens/parts';
import './ui/home.css';

/** "Log a chore": what's due or coming up, each with a one-tap Done (toast with Undo). */
export default function AddChore({ m, onDone }: AddProps & { m: HomeM }) {
  const rows = m.rows.filter((r) => isDue(r.status) || r.status.state === 'soon');
  return (
    <BaseContext.Provider value={base}>
      <div className="stack hm-add">
        {rows.length ? (
          <Card flush>
            {rows.map((r) => <ItemRow key={r.item.id} row={r} today={m.today} big onDone={onDone} />)}
          </Card>
        ) : (
          <Card>
            <Empty title="Nothing due" text={m.card.sub} />
          </Card>
        )}
        <a className="btn ghost block small" href={href(m.settings.onboarded ? 'new' : '')}>New item</a>
      </div>
    </BaseContext.Provider>
  );
}
