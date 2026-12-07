import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { addDays, fmtRelDay, isISODate, longDay } from '../../../core/dates';
import { toast } from '../../../core/toast';
import { Card, Empty, Header } from '../../../ui/kit';
import { dailyPrompt } from '../domain/prompts';
import { groupByMonth, searchEntries } from '../domain/text';
import type { JournalM } from '../model';
import { go } from '../router';
import { repo } from '../store';
import { Editor } from './Editor';
import { EntryRow, Group } from './parts';

/** Every entry by month, with search and a way to write for any past day. */
export function Entries({ m }: { m: JournalM }) {
  const [q, setQ] = useState('');
  const [day, setDay] = useState(addDays(m.today, -1));
  const groups = useMemo(() => groupByMonth(searchEntries(m.entries, q)), [m.entries, q]);
  const validDay = isISODate(day) && day <= m.today;

  return (
    <div className="screen">
      <Header eyebrow={`${m.count} ${m.count === 1 ? 'entry' : 'entries'}`} title="Entries" />

      <input
        className="input text"
        type="search"
        aria-label="Search entries"
        placeholder="Search words or #tags"
        value={q}
        enterKeyHint="search"
        autoComplete="off"
        autoCapitalize="none"
        onChange={(e) => setQ(e.target.value)}
      />

      <Card>
        <div className="card-title">
          <div className="eyebrow">Another day</div>
        </div>
        <div className="row">
          <input className="input grow jr-day" type="date" aria-label="Day to write for" value={day} max={m.today} onChange={(e) => setDay(e.target.value)} />
          <button type="button" className="btn secondary sm" disabled={!validDay} onClick={() => go(`entry/${day}`)}>
            {m.byDate.has(day) ? 'Edit' : 'Write'}
          </button>
        </div>
      </Card>

      {groups.length === 0 ? (
        <Card>
          <Empty title={q.trim() ? 'Nothing matches' : 'No entries yet'} text={q.trim() ? 'Try another word or a #tag.' : 'Write today’s line on the Today page.'} />
        </Card>
      ) : (
        groups.map((g) => (
          <Group key={g.key} title={g.label}>
            {g.entries.map((e) => <EntryRow key={e.date} e={e} />)}
          </Group>
        ))
      )}
    </div>
  );
}

/** Edit (or write) the entry for any day up to today. */
export function EntryEdit({ m, date }: { m: JournalM; date: string }) {
  if (!isISODate(date) || date > m.today) {
    return (
      <div className="screen">
        <Header title="Entry" backTo="entries" backLabel="Entries" />
        <Card>
          <Empty title="Can’t write for that day" text="Pick a day up to today." />
        </Card>
      </div>
    );
  }
  const e = m.byDate.get(date);
  return (
    <div className="screen">
      <Header eyebrow={longDay(date)} title={fmtRelDay(date, m.today)} backTo="entries" backLabel="Entries" />
      <Card>
        {m.settings.prompts && !e && <div className="h3 jr-prompt">{dailyPrompt(date)}</div>}
        <Editor key={`${date}:${e?.updatedAt ?? 0}`} date={date} entry={e} recentTags={m.recentTags} placeholder="One line about the day" onSaved={() => go('entries')} />
      </Card>
      {e && (
        <button
          type="button"
          className="btn ghost danger-text"
          onClick={async () => {
            const prev = await repo.deleteEntry(date);
            toast('Entry deleted', { label: 'Undo', run: () => void repo.restoreEntry(date, prev) });
            go('entries');
          }}
        >
          <Trash2 size={18} aria-hidden="true" />
          Delete entry
        </button>
      )}
    </div>
  );
}
