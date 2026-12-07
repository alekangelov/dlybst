import { useState } from 'react';
import { fmtDay } from '../../../core/dates';
import { toast } from '../../../core/toast';
import { Card, Empty, Header } from '../../../ui/kit';
import { entryLabel } from '../domain/history';
import { canSkip, dueLabel, statusOf } from '../domain/items';
import type { HomeModel } from '../model';
import { go } from '../router';
import { repo } from '../store';
import { ItemForm } from './ItemForm';
import { markDone, markSkip } from './parts';

/** One item: status with Done / Skip, every field editable in place, its history, delete. */
export function ItemEdit({ m, id }: { m: HomeModel; id: string }) {
  const it = m.items.find((i) => i.id === id);
  const [confirm, setConfirm] = useState(false);
  if (!it) {
    return (
      <div className="screen">
        <Header backTo="" title="Not found" />
        <Card><Empty title="This item is gone" text="It may have been deleted." /></Card>
      </div>
    );
  }
  const st = statusOf(it, m.today);
  const history = m.log.filter((e) => e.itemId === it.id).reverse();
  return (
    <div className="screen">
      <Header backTo="" eyebrow={it.kind === 'admin' ? 'Admin' : 'Chore'} title={it.name} />

      <Card>
        {it.active ? (
          <div className="stack">
            <div className="between">
              <div>
                <div className={`h3 num${st.state === 'overdue' ? ' warn-text' : ''}`}>{dueLabel(st)}</div>
                <div className="small muted">{fmtDay(it.nextDate)}</div>
              </div>
            </div>
            <div className="row">
              <button type="button" className="btn primary grow" onClick={() => void markDone(it, m.today)}>Done</button>
              {canSkip(it) && <button type="button" className="btn secondary" onClick={() => void markSkip(it, m.today)}>Skip</button>}
            </div>
          </div>
        ) : (
          <div className="between">
            <div>
              <div className="h3">Done</div>
              <div className="small muted">Retired · was due {fmtDay(it.nextDate)}</div>
            </div>
            <button type="button" className="btn secondary sm" onClick={() => void repo.updateItem(it.id, { active: true })}>Track again</button>
          </div>
        )}
      </Card>

      <ItemForm draft={it} onChange={(p) => void repo.updateItem(it.id, p)} />

      <div className="s-group">
        <div className="eyebrow s-cap">History</div>
        <Card flush>
          {history.length === 0 ? (
            <div className="s-pad small muted">Nothing logged yet.</div>
          ) : (
            history.slice(0, 30).map((e) => (
              <div className="hm-hist" key={e.id}>
                <span className="num">{fmtDay(e.date)}</span>
                <span className="muted small">{entryLabel(e)}</span>
              </div>
            ))
          )}
        </Card>
      </div>

      <button
        type="button"
        className="btn danger block"
        onClick={async () => {
          if (!confirm) {
            setConfirm(true);
            return;
          }
          await repo.deleteItem(it.id);
          toast(`Deleted ${it.name}`);
          go('all');
        }}
      >
        {confirm ? 'Tap again to delete' : 'Delete item'}
      </button>
    </div>
  );
}
