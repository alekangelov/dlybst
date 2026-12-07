import { MessageCircle, Phone, Users } from 'lucide-react';
import { useState } from 'react';
import type { ISODate } from '../../../core/dates';
import { toast } from '../../../core/toast';
import { Chips, NumInput } from '../../../ui/kit';
import { KIND_LABEL, KIND_PAST } from '../domain/people';
import { KINDS, type ContactKind, type Person } from '../domain/types';
import { repo } from '../store';

export const KIND_ICON = { call: Phone, text: MessageCircle, met: Users } as const;

/** Logs a contact and offers Undo. */
export async function quickLog(p: Person, kind: ContactKind, date?: ISODate): Promise<void> {
  const c = await repo.logContact(p.id, kind, date);
  toast(`${KIND_PAST[kind]} ${p.name}`, { label: 'Undo', run: () => void repo.deleteContact(c.id) });
}

/** Three round 44px buttons: call / text / met. */
export function KindButtons({ person, date }: { person: Person; date?: ISODate }) {
  return (
    <div className="pp-kinds" role="group" aria-label={`Log contact with ${person.name}`}>
      {KINDS.map((k) => {
        const Icon = KIND_ICON[k];
        return (
          <button key={k} type="button" className="icon-btn" aria-label={`${KIND_LABEL[k]} ${person.name}`} title={KIND_LABEL[k]} onClick={() => void quickLog(person, k, date)}>
            <Icon aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

const PRESETS = [
  { value: '7', label: '1w' },
  { value: '14', label: '2w' },
  { value: '30', label: '1m' },
  { value: '90', label: '3m' },
  { value: 'custom', label: 'Custom' },
];

/** Cadence chips (1w / 2w / 1m / 3m) with a custom number of days. */
export function CadencePicker({ value, onChange }: { value: number; onChange: (days: number) => void }) {
  const preset = PRESETS.some((p) => p.value === String(value));
  const [custom, setCustom] = useState(!preset);
  return (
    <div className="stack" style={{ gap: 8 }}>
      <Chips
        label="How often"
        options={PRESETS}
        value={custom ? 'custom' : String(value)}
        onChange={(v) => {
          if (v === 'custom') setCustom(true);
          else {
            setCustom(false);
            onChange(Number(v));
          }
        }}
      />
      {custom && (
        <div className="row">
          <span className="small muted">Every</span>
          <div style={{ width: 88 }}>
            <NumInput value={value} label="Days between contacts" center onCommit={(v) => v !== undefined && v >= 1 && onChange(Math.round(v))} />
          </div>
          <span className="small muted">days</span>
        </div>
      )}
    </div>
  );
}
