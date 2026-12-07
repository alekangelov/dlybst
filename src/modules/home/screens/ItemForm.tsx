import { useEffect, useState } from 'react';
import { isISODate } from '../../../core/dates';
import type { Every } from '../../../core/recurrence';
import { Card, Field, NumInput, Segmented, TextInput, Toggle } from '../../../ui/kit';
import type { ItemPatch } from '../db/repo';
import { DEFAULT_REMIND } from '../domain/items';
import { ICON_KEYS, type ItemDraft, type Kind } from '../domain/types';
import { ICONS } from '../ui/icons';

type Unit = Every['unit'] | 'once';

const UNITS: { value: Unit; label: string }[] = [
  { value: 'once', label: 'Once' },
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

/** Multi-line notes, saved on blur. */
function Notes({ value, onCommit }: { value: string; onCommit: (v: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <textarea
      className="input hm-notes"
      aria-label="Notes"
      placeholder="Model, policy number, where the spare is…"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => text !== value && onCommit(text)}
    />
  );
}

/** Name, kind, icon, cadence, due date, from-done, remind days, notes. Every change goes straight to `onChange`. */
export function ItemForm({ draft, onChange }: { draft: ItemDraft; onChange: (p: ItemPatch) => void }) {
  const unit: Unit = draft.every?.unit ?? 'once';
  const setUnit = (u: Unit) => onChange({ every: u === 'once' ? undefined : { n: draft.every?.n ?? 1, unit: u } });
  return (
    <>
      <Card>
        <div className="stack">
          <Field label="Name">
            <TextInput value={draft.name} onCommit={(name) => onChange({ name })} label="Name" placeholder="Replace water filter" />
          </Field>
          <Segmented<Kind>
            label="Kind"
            value={draft.kind}
            onChange={(kind) => onChange({ kind })}
            options={[
              { value: 'chore', label: 'Chore' },
              { value: 'admin', label: 'Admin' },
            ]}
          />
          <div className="hm-icons" role="group" aria-label="Icon">
            {ICON_KEYS.map((k) => {
              const I = ICONS[k].icon;
              return (
                <button key={k} type="button" aria-label={ICONS[k].label} aria-pressed={draft.icon === k} onClick={() => onChange({ icon: k })}>
                  <I />
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      <Card>
        <div className="stack">
          {/* Not a <label>: it would forward taps to the first button inside. */}
          <div className="field">
            <span>{draft.every ? 'Repeats every' : 'Repeats'}</span>
            <div className={draft.every ? 'hm-cad' : undefined}>
              {draft.every && (
                <NumInput center label="Every how many" value={draft.every.n} onCommit={(v) => v && v >= 1 && onChange({ every: { n: Math.round(v), unit: draft.every!.unit } })} />
              )}
              <Segmented<Unit> label="Repeat unit" value={unit} onChange={setUnit} options={UNITS} />
            </div>
          </div>
          <Field label={draft.every ? 'Next due' : 'Due date'}>
            <input
              className="input"
              type="date"
              aria-label={draft.every ? 'Next due' : 'Due date'}
              value={draft.nextDate}
              onChange={(e) => isISODate(e.target.value) && onChange({ nextDate: e.target.value })}
            />
          </Field>
          {draft.every && (
            <div className="between">
              <div className="grow">
                <div>Count from when done</div>
                <div className="small muted">{draft.fromDone ? 'Next due is one interval after you do it.' : 'Stays on the schedule, even if done late.'}</div>
              </div>
              <Toggle checked={!!draft.fromDone} onChange={(fromDone) => onChange({ fromDone })} label="Count from when done" />
            </div>
          )}
          <div className="between">
            <div className="grow">
              <div>Remind ahead</div>
              <div className="small muted">Days before it shows as due soon</div>
            </div>
            <span className="s-num">
              <NumInput
                label="Remind days ahead"
                value={draft.remindDays}
                placeholder={String(DEFAULT_REMIND[draft.kind])}
                onCommit={(v) => onChange({ remindDays: v === undefined ? undefined : Math.max(0, Math.round(v)) })}
              />
              <span className="s-unit">d</span>
            </span>
          </div>
        </div>
      </Card>

      <Card>
        <Field label="Notes">
          <Notes value={draft.notes ?? ''} onCommit={(notes) => onChange({ notes: notes.trim() ? notes : undefined })} />
        </Field>
      </Card>
    </>
  );
}
