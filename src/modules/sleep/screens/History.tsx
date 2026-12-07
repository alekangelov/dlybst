import { useState } from 'react';
import { fmtRelDay } from '../../../core/dates';
import { toast } from '../../../core/toast';
import { Card, Empty, Header, Sheet } from '../../../ui/kit';
import { durationMin, onTarget } from '../domain/sleep';
import { clockOf, fmtClock, fmtDur } from '../domain/time';
import type { Night } from '../domain/types';
import type { SleepM } from '../model';
import { href } from '../router';
import { repo } from '../store';
import { draftFor, NightForm } from './NightForm';

/** Every night, newest first; tap one to edit or delete it. */
export function History({ m }: { m: SleepM }) {
  const [open, setOpen] = useState<Night | undefined>();
  const [limit, setLimit] = useState(60);
  const list = [...m.nights].reverse();
  const close = () => setOpen(undefined);

  async function remove(n: Night) {
    await repo.deleteNight(n.id);
    close();
    toast('Night deleted', { label: 'Undo', run: () => void repo.restoreNights([n]) });
  }

  return (
    <div className="screen">
      <Header title="History" right={<a className="btn secondary sm" href={href('add')}>Log</a>} />
      <Card flush>
        {list.length ? (
          list.slice(0, limit).map((n) => {
            const nap = m.napMin.get(n.date);
            const ok = onTarget(n, m.settings.targetMin);
            return (
              <button key={n.id} type="button" className="list-row sl-row" onClick={() => setOpen(n)}>
                <span className="grow">
                  <span className="sl-row-d">{fmtRelDay(n.date, m.today)}</span>
                  <span className="s-sub num">
                    {fmtClock(clockOf(n.bedAt))} – {fmtClock(clockOf(n.wakeAt))}
                    {n.quality !== undefined && ` · Q${n.quality}`}
                    {nap ? ` · nap ${fmtDur(nap)}` : ''}
                  </span>
                </span>
                <span className={`num sl-row-v${ok ? '' : ' muted'}`}>{fmtDur(durationMin(n))}</span>
              </button>
            );
          })
        ) : (
          <Empty title="No nights yet" text="Log this morning from the Add tab." />
        )}
      </Card>
      {list.length > limit && (
        <button type="button" className="btn secondary block" onClick={() => setLimit(limit + 120)}>
          Show more ({list.length - limit})
        </button>
      )}
      <Sheet open={!!open} onClose={close} title="Edit night">
        {open && (
          <NightForm
            key={open.id}
            m={m}
            initial={draftFor(m, open.date, open)}
            pickDate="any"
            submit="Save"
            onSaved={close}
            extra={
              <button type="button" className="btn danger block" onClick={() => void remove(open)}>
                Delete night
              </button>
            }
          />
        )}
      </Sheet>
    </div>
  );
}
