import { Check, ChevronsRight } from 'lucide-react';
import { useState } from 'react';
import type { ISODate } from '../../../core/dates';
import { toast } from '../../../core/toast';
import { cadenceLabel, canSkip, dueLabel, isDue, type Row } from '../domain/items';
import type { Item } from '../domain/types';
import { href } from '../router';
import { repo } from '../store';
import { ItemIcon } from '../ui/icons';

/** Done today, with an Undo toast. */
export async function markDone(item: Item, today: ISODate): Promise<boolean> {
  const r = await repo.done(item.id, today);
  if (!r) return false;
  toast(item.every ? `Done · ${item.name}` : `${item.name} · done`, { label: 'Undo', run: () => void repo.undo(r) });
  return true;
}

export async function markSkip(item: Item, today: ISODate): Promise<boolean> {
  const r = await repo.skip(item.id, today);
  if (!r) return false;
  toast(`Skipped · ${item.name}`, { label: 'Undo', run: () => void repo.undo(r) });
  return true;
}

/** Status words under the name: "2 days late · Weekly". Overdue in amber (with the words, never colour alone). */
export function RowSub({ row }: { row: Row }) {
  const late = row.status.state === 'overdue';
  return (
    <span className="hm-sub num">
      <span className={late ? 'warn-text' : undefined}>{dueLabel(row.status)}</span> · {cadenceLabel(row.item)}
    </span>
  );
}

/**
 * One item: icon + name link into its detail, then Done (and Skip for repeating ones) when it's due or coming up.
 * `big` is the Add tab's one-tap variant.
 */
export function ItemRow({ row, today, big, onDone }: { row: Row; today: ISODate; big?: boolean; onDone?: () => void }) {
  const [busy, setBusy] = useState(false);
  const { item } = row;
  const actionable = isDue(row.status) || row.status.state === 'soon';
  const run = async (f: typeof markDone) => {
    if (busy) return;
    setBusy(true);
    const ok = await f(item, today).finally(() => setBusy(false));
    if (ok) onDone?.();
  };
  return (
    <div className="hm-row">
      <a className="hm-main" href={href(`item/${item.id}`)}>
        <ItemIcon item={item} />
        <span className="hm-text">
          <span className="hm-name">{item.name}</span>
          <RowSub row={row} />
        </span>
      </a>
      {actionable && (
        <span className="hm-acts">
          {!big && canSkip(item) && (
            <button type="button" className="icon-btn plain" aria-label={`Skip ${item.name}`} disabled={busy} onClick={() => void run(markSkip)}>
              <ChevronsRight />
            </button>
          )}
          <button type="button" className={`btn ${big ? 'primary' : 'secondary sm'}`} disabled={busy} onClick={() => void run(markDone)}>
            {big && <Check size={18} aria-hidden="true" />}
            Done
          </button>
        </span>
      )}
    </div>
  );
}
