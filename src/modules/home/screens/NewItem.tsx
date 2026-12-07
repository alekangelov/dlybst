import { useRef, useState } from 'react';
import { toast } from '../../../core/toast';
import { Card, Chips, Header } from '../../../ui/kit';
import { patchItem, type ItemPatch } from '../db/repo';
import { defaultDate, PRESETS, presetDraft } from '../domain/presets';
import type { Item, ItemDraft } from '../domain/types';
import type { HomeModel } from '../model';
import { go } from '../router';
import { repo } from '../store';
import { ItemForm } from './ItemForm';

const blank = (today: string): ItemDraft => ({ name: '', kind: 'chore', every: { n: 1, unit: 'month' }, fromDone: true, nextDate: defaultDate({ every: { n: 1, unit: 'month' } }, today) });

/** New item: start from a preset chip or from scratch. */
export function NewItem({ m }: { m: HomeModel }) {
  const [preset, setPreset] = useState<string | undefined>();
  const [draft, setDraft] = useState<ItemDraft>(() => blank(m.today));
  const [saving, setSaving] = useState(false);
  // The name commits on blur, which fires just before the button's click: read the latest draft from a ref.
  const latest = useRef(draft);
  latest.current = draft;
  // Same patch rules as editing (undefined removes a field), applied to the local draft.
  const change = (p: ItemPatch) => {
    latest.current = patchItem({ ...latest.current, id: '', active: true, createdAt: 0 } as Item, p);
    setDraft(latest.current);
  };
  const pick = (id: string) => {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    setPreset(id);
    latest.current = presetDraft(p, m.today);
    setDraft(latest.current);
  };
  const save = async () => {
    const d = latest.current;
    if (saving) return;
    if (!d.name.trim()) {
      toast('Give it a name first');
      return;
    }
    setSaving(true);
    try {
      const it = await repo.addItem(d);
      toast(`Added ${it.name}`);
      go('');
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="screen">
      <Header backTo="" title="New item" />
      <div className="s-group">
        <div className="eyebrow s-cap">Start from</div>
        <Card>
          <Chips label="Presets" value={preset} onChange={pick} options={PRESETS.map((p) => ({ value: p.id, label: p.name }))} />
        </Card>
      </div>
      <ItemForm key={preset ?? 'blank'} draft={draft} onChange={change} />
      <button type="button" className="btn primary block" disabled={saving} onClick={() => void save()}>
        Add item
      </button>
    </div>
  );
}
