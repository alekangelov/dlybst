import { useState } from 'react';
import { toast } from '../../../core/toast';
import { Card, Field, Header } from '../../../ui/kit';
import { normaliseBirthday } from '../domain/birthdays';
import { go } from '../router';
import { repo } from '../store';
import { CadencePicker } from './parts';

export function NewPerson() {
  const [name, setName] = useState('');
  const [cadence, setCadence] = useState(14);
  const [birthday, setBirthday] = useState('');
  const [saving, setSaving] = useState(false);
  const bday = normaliseBirthday(birthday);
  const badBday = birthday.trim() !== '' && !bday;

  const save = async () => {
    if (!name.trim() || badBday) return;
    setSaving(true);
    const p = await repo.addPerson({ name, cadenceDays: cadence, ...(bday ? { birthday: bday } : {}) });
    toast(`Added ${p.name}`);
    go(`person/${p.id}`);
  };

  return (
    <div className="screen">
      <Header backTo="people" backLabel="People" title="New person" />
      <Card>
        <div className="stack" style={{ gap: 14 }}>
          <Field label="Name">
            <input className="input text" value={name} placeholder="Mom" autoComplete="off" aria-label="Name" onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="field">
            <span>Stay in touch</span>
            <CadencePicker value={cadence} onChange={setCadence} />
          </div>
          <Field label="Birthday (optional)">
            <input className="input text" value={birthday} placeholder="4.3.1990 or 4.3." aria-label="Birthday" aria-invalid={badBday} onChange={(e) => setBirthday(e.target.value)} />
          </Field>
          {badBday && <div className="small warn-text">Use day.month, with the year if you know it.</div>}
        </div>
      </Card>
      <button type="button" className="btn primary block" disabled={!name.trim() || badBday || saving} onClick={() => void save()}>
        Add person
      </button>
    </div>
  );
}
