import type { AddProps } from '../../core/module';
import { BaseContext } from '../../core/router';
import type { JournalM } from './model';
import { base } from './router';
import { Editor } from './screens/Editor';
import './ui/journal.css';

/** Today's line inside the shared Add sheet: tap a mood, type, Save. Editing again updates the same entry. */
export default function JournalAdd({ onDone, m }: AddProps & { m: JournalM }) {
  const e = m.todayEntry;
  return (
    <BaseContext.Provider value={base}>
      <div className="stack jr-add">
        {m.settings.prompts && <div className="h3 jr-prompt">{m.prompt}</div>}
        <Editor key={`${m.today}:${e?.updatedAt ?? 0}`} date={m.today} entry={e} recentTags={m.recentTags} placeholder={m.settings.prompts ? 'One line is enough' : 'One line about today'} onSaved={onDone} />
        {m.streak > 0 && <div className="small muted jr-center">{m.streak}-day streak{m.wroteToday ? '' : ' — keep it'}</div>}
      </div>
    </BaseContext.Provider>
  );
}
