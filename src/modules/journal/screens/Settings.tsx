import { fmtDay } from '../../../core/dates';
import { Header, Toggle } from '../../../ui/kit';
import type { JournalM } from '../model';
import { repo } from '../store';
import { Group, Row } from './parts';

export function Settings({ m }: { m: JournalM }) {
  const first = m.entries[0]?.date;
  return (
    <div className="screen">
      <Header eyebrow="Journal" title="Settings" />
      <Group footer="A short question on Today and above the editor, a new one each day.">
        <Row label="Daily prompt">
          <Toggle label="Daily prompt" checked={m.settings.prompts} onChange={(v) => void repo.updateSettings({ prompts: v })} />
        </Row>
      </Group>
      <Group title="Your journal">
        <Row label="Entries">
          <span className="muted num">{m.count}</span>
        </Row>
        <Row label="Best streak">
          <span className="muted num">{m.best} {m.best === 1 ? 'day' : 'days'}</span>
        </Row>
        {first && (
          <Row label="First entry">
            <span className="muted num">
              {fmtDay(first)} {first.slice(0, 4)}
            </span>
          </Row>
        )}
      </Group>
    </div>
  );
}
