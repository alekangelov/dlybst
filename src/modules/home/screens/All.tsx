import { Plus } from 'lucide-react';
import { fmtDay } from '../../../core/dates';
import { Card, Empty, Header, LinkRow } from '../../../ui/kit';
import { cadenceLabel } from '../domain/items';
import type { Item } from '../domain/types';
import type { HomeModel } from '../model';
import { href } from '../router';
import { ItemIcon } from '../ui/icons';

const byName = (a: Item, b: Item) => a.name.localeCompare(b.name);

function Group({ title, items, retired }: { title: string; items: Item[]; retired?: boolean }) {
  if (!items.length) return null;
  return (
    <div className="s-group">
      <div className="eyebrow s-cap">{title}</div>
      <Card flush>
        {items.map((it) => (
          <LinkRow
            key={it.id}
            to={`item/${it.id}`}
            label={
              <span className="s-ilabel">
                <ItemIcon item={it} />
                <span className="hm-text">
                  <span className="hm-name">{it.name}</span>
                  <span className="hm-sub">{cadenceLabel(it)}</span>
                </span>
              </span>
            }
            value={retired ? 'Done' : fmtDay(it.nextDate)}
          />
        ))}
      </Card>
    </div>
  );
}

/** Every item, chores and admin, plus retired one-offs. */
export function All({ m }: { m: HomeModel }) {
  const active = m.items.filter((i) => i.active).sort(byName);
  const retired = m.items.filter((i) => !i.active).sort(byName);
  return (
    <div className="screen">
      <Header
        title="All items"
        right={
          <a className="icon-btn" href={href('new')} aria-label="New item">
            <Plus />
          </a>
        }
      />
      {m.items.length === 0 && (
        <Card>
          <Empty title="Nothing tracked yet" action={<a className="btn primary" href={href('new')}>New item</a>} />
        </Card>
      )}
      <Group title="Chores" items={active.filter((i) => i.kind === 'chore')} />
      <Group title="Admin" items={active.filter((i) => i.kind === 'admin')} />
      <Group title="Done and retired" items={retired} retired />
    </div>
  );
}
