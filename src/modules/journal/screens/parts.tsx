import type { ReactNode } from 'react';
import { dowShort } from '../../../core/dates';
import { Card } from '../../../ui/kit';
import { MOOD_LABELS } from '../domain/text';
import type { Entry } from '../domain/types';
import { href } from '../router';

/** Grouped list: caption above, flush card, optional footnote below. */
export function Group(props: { title?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  return (
    <div className="s-group">
      {props.title && <div className="eyebrow s-cap">{props.title}</div>}
      <Card flush>{props.children}</Card>
      {props.footer && <div className="s-foot">{props.footer}</div>}
    </div>
  );
}

/** Settings row: label (and optional subtitle) left, control right. */
export function Row(props: { label: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="list-row s-row">
      <div className="grow">
        <div>{props.label}</div>
        {props.sub && <div className="s-sub">{props.sub}</div>}
      </div>
      {props.children}
    </div>
  );
}

/** Small mood badge: "4" with the word for screen readers. */
export function MoodBadge({ mood }: { mood: Entry['mood'] }) {
  if (mood === undefined) return null;
  return (
    <span className={`jr-badge m${mood}`} aria-label={`Mood ${mood}, ${MOOD_LABELS[mood]}`}>
      {mood}
    </span>
  );
}

/** One entry in a list: date, the line (one row, ellipsis), tags, mood. Taps through to edit. */
export function EntryRow({ e }: { e: Entry }) {
  return (
    <a className="list-row jr-row" href={href(`entry/${e.date}`)}>
      <span className="jr-date num">
        <span>{dowShort(e.date)}</span>
        <b>{Number(e.date.slice(8, 10))}</b>
      </span>
      <span className="grow">
        <span className="jr-text">{e.text || <span className="muted">Mood only</span>}</span>
        {e.tags.length > 0 && <span className="jr-rtags tiny muted">{e.tags.map((t) => `#${t}`).join(' ')}</span>}
      </span>
      <MoodBadge mood={e.mood} />
    </a>
  );
}
