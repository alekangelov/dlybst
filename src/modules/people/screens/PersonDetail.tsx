import { Archive, ArchiveRestore, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fmtRelDay } from '../../../core/dates';
import { toast } from '../../../core/toast';
import { Card, Empty, Header, TextInput } from '../../../ui/kit';
import { birthdayInput, nextBirthday, normaliseBirthday } from '../domain/birthdays';
import { dueLabel, type PeopleModel } from '../domain/derive';
import { cadenceLabel, historyOf, inDaysLabel, KIND_LABEL } from '../domain/people';
import type { Contact } from '../domain/types';
import { go } from '../router';
import { repo } from '../store';
import { CadencePicker, KIND_ICON, KindButtons } from './parts';

export function PersonDetail({ m, id }: { m: PeopleModel; id: string }) {
  const p = m.people.find((x) => x.id === id);
  const [gift, setGift] = useState('');
  const [bday, setBday] = useState(birthdayInput(p?.birthday));
  const [notes, setNotes] = useState(p?.notes ?? '');
  const [showAll, setShowAll] = useState(false);
  useEffect(() => setBday(birthdayInput(p?.birthday)), [p?.birthday]);
  useEffect(() => setNotes(p?.notes ?? ''), [p?.notes]);

  if (!p) {
    return (
      <div className="screen">
        <Header backTo="people" backLabel="People" title="Not found" />
        <Empty title="This person was deleted." />
      </div>
    );
  }
  const s = m.status.get(p.id);
  const next = nextBirthday(p.birthday, m.today);
  const history = historyOf(p.id, m.log);
  const shown = showAll ? history : history.slice(0, 10);

  const commitBday = () => {
    const t = bday.trim();
    if (!t) {
      if (p.birthday) void repo.updatePerson(p.id, { birthday: '' });
      return;
    }
    const v = normaliseBirthday(t);
    if (!v) {
      toast('Use day.month, with the year if you know it');
      setBday(birthdayInput(p.birthday));
      return;
    }
    if (v !== p.birthday) void repo.updatePerson(p.id, { birthday: v });
  };

  const addGift = () => {
    if (!gift.trim()) return;
    void repo.addGift(p.id, gift);
    setGift('');
  };

  const removeContact = async (c: Contact) => {
    await repo.deleteContact(c.id);
    toast('Contact removed', { label: 'Undo', run: () => void repo.restore({ contacts: [c] }) });
  };

  const remove = async () => {
    if (!window.confirm(`Delete ${p.name} and their history?`)) return;
    const removed = await repo.deletePerson(p.id);
    go('people');
    toast(`Deleted ${p.name}`, { label: 'Undo', run: () => void repo.restore(removed) });
  };

  return (
    <div className="screen">
      <Header
        backTo="people"
        backLabel="People"
        eyebrow={p.archived ? 'Archived' : s ? `${cadenceLabel(p.cadenceDays)} · ${dueLabel(s)}` : cadenceLabel(p.cadenceDays)}
        title={p.name}
      />

      {!p.archived && (
        <Card>
          <div className="between">
            <div className="grow">
              <div className="eyebrow">Last contact</div>
              <div className={`h3 num ${s?.long ? 'warn-text' : ''}`}>{s?.last ? inDaysLabel(-s.since).replace(/^./, (c) => c.toUpperCase()) : 'Not yet'}</div>
            </div>
            <KindButtons person={p} />
          </div>
        </Card>
      )}

      <section className="s-group">
        <div className="eyebrow s-cap">Details</div>
        <Card flush>
          <div className="list-row s-row">
            <span className="grow">Name</span>
            <span className="s-text">
              <TextInput value={p.name} label="Name" onCommit={(v) => void repo.updatePerson(p.id, { name: v })} />
            </span>
          </div>
          <div className="s-pad pp-pad">
            <div className="small muted" style={{ marginBottom: 8 }}>Stay in touch {cadenceLabel(p.cadenceDays)}</div>
            <CadencePicker value={p.cadenceDays} onChange={(d) => void repo.updatePerson(p.id, { cadenceDays: d })} />
          </div>
          <div className="list-row s-row">
            <span className="grow">
              Birthday
              {next && <div className="s-sub">{inDaysLabel(next.inDays)}{next.turns !== undefined ? ` · turns ${next.turns}` : ''}</div>}
            </span>
            <span className="s-text">
              <input
                className="input text"
                value={bday}
                placeholder="4.3.1990"
                aria-label="Birthday"
                onChange={(e) => setBday(e.target.value)}
                onBlur={commitBday}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
            </span>
          </div>
        </Card>
      </section>

      <section className="s-group">
        <div className="eyebrow s-cap">Notes</div>
        <Card>
          <textarea
            className="input text pp-notes"
            value={notes}
            placeholder="Kids’ names, what they’re up to, what to ask about"
            aria-label="Notes"
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => notes.trim() !== (p.notes ?? '') && void repo.updatePerson(p.id, { notes: notes.trim() })}
          />
        </Card>
      </section>

      <section className="s-group">
        <div className="eyebrow s-cap">Gift ideas</div>
        <Card flush>
          {p.gifts.map((g, i) => (
            <div key={`${i}-${g}`} className="list-row">
              <span className="grow">{g}</span>
              <button type="button" className="icon-btn plain s-del" aria-label={`Remove ${g}`} onClick={() => void repo.removeGift(p.id, i)}>
                <X />
              </button>
            </div>
          ))}
          <form
            className="list-row pp-add"
            onSubmit={(e) => {
              e.preventDefault();
              addGift();
            }}
          >
            <input className="input text grow" value={gift} placeholder="Add an idea" aria-label="New gift idea" onChange={(e) => setGift(e.target.value)} />
            <button type="submit" className="icon-btn" aria-label="Add gift idea" disabled={!gift.trim()}>
              <Plus />
            </button>
          </form>
        </Card>
      </section>

      <section className="s-group">
        <div className="eyebrow s-cap">History · {history.length}</div>
        <Card flush>
          {!history.length && <div className="s-pad"><Empty title="No contact logged yet" /></div>}
          {shown.map((c) => {
            const Icon = KIND_ICON[c.kind];
            return (
              <div key={c.id} className="list-row">
                <Icon className="pp-ic" aria-hidden="true" />
                <span className="grow pp-who">
                  <span>{KIND_LABEL[c.kind]}</span>
                  {c.note && <span className="small muted">{c.note}</span>}
                </span>
                <span className="small muted num">{fmtRelDay(c.date, m.today)}</span>
                <button type="button" className="icon-btn plain s-del" aria-label={`Remove ${KIND_LABEL[c.kind].toLowerCase()} on ${c.date}`} onClick={() => void removeContact(c)}>
                  <X />
                </button>
              </div>
            );
          })}
          {history.length > shown.length && (
            <button type="button" className="list-row s-action" onClick={() => setShowAll(true)}>
              Show all {history.length}
            </button>
          )}
        </Card>
      </section>

      <Card flush>
        <button type="button" className="list-row s-action" onClick={() => void repo.archivePerson(p.id, !p.archived)}>
          {p.archived ? <ArchiveRestore size={20} aria-hidden="true" /> : <Archive size={20} aria-hidden="true" />}
          <span className="grow">{p.archived ? 'Unarchive' : 'Archive'}</span>
        </button>
        <button type="button" className="list-row s-action danger-text" onClick={() => void remove()}>
          <Trash2 size={20} aria-hidden="true" />
          <span className="grow">Delete</span>
        </button>
      </Card>
      <div className="s-foot">Archived people stay in your history but leave the queue.</div>
    </div>
  );
}
