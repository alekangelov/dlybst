import { fmtDay, longDay } from '../../../core/dates';
import { Card, CountUp, Header, LinkRow, Stat } from '../../../ui/kit';
import type { JournalM } from '../model';
import { href } from '../router';
import { Editor } from './Editor';
import { EntryRow, Group, MoodBadge } from './parts';

/** Today's line, the streak, "On this day" and the last few entries. */
export function Home({ m }: { m: JournalM }) {
  const e = m.todayEntry;
  const recent = m.entries.filter((x) => x.date < m.today).slice(-7).reverse();
  return (
    <div className="screen">
      <Header eyebrow={longDay(m.today)} title="Journal" />

      <Card>
        <div className="card-title">
          <div className="eyebrow">{m.settings.prompts ? 'Today’s prompt' : 'Today'}</div>
          {m.wroteToday && <span className="chip">Written</span>}
        </div>
        {m.settings.prompts && <div className="h3 jr-prompt">{m.prompt}</div>}
        <Editor key={`${m.today}:${e?.updatedAt ?? 0}`} date={m.today} entry={e} recentTags={m.recentTags} placeholder={m.settings.prompts ? 'One line is enough' : 'One line about today'} />
      </Card>

      {m.count > 0 ? (
        <Card>
          <div className="grid3">
            <Stat v={<span className="num"><CountUp value={m.streak} /></span>} k={m.wroteToday || m.streak === 0 ? 'Streak' : 'Streak · keep it'} />
            <Stat v={<span className="num"><CountUp value={m.best} /></span>} k="Best" />
            <Stat v={<span className="num"><CountUp value={m.count} /></span>} k="Entries" />
          </div>
        </Card>
      ) : (
        <div className="small muted jr-center">One line a day, and a mood if you like. That’s the whole thing.</div>
      )}

      {m.memories.length > 0 && (
        <Card>
          <div className="card-title">
            <div className="eyebrow">On this day</div>
          </div>
          <div className="stack jr-memories">
            {m.memories.map((x) => (
              <a key={x.entry.date} className="jr-memory" href={href(`entry/${x.entry.date}`)}>
                <div className="between">
                  <span className="small muted">
                    {x.label} · {fmtDay(x.entry.date)} {x.entry.date.slice(0, 4)}
                  </span>
                  <MoodBadge mood={x.entry.mood} />
                </div>
                <div className="jr-quote">{x.entry.text ? `“${x.entry.text}”` : 'Mood only'}</div>
              </a>
            ))}
          </div>
        </Card>
      )}

      {recent.length > 0 && (
        <Group title="Recent">
          {recent.map((x) => <EntryRow key={x.date} e={x} />)}
          <LinkRow to="entries" label="All entries" value={m.count} />
        </Group>
      )}
    </div>
  );
}
