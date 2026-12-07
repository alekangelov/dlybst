import { Annoyed, Frown, Laugh, type LucideIcon, Meh, Plus, Smile } from 'lucide-react';
import { useState } from 'react';
import { toast } from '../../../core/toast';
import { cleanTags, cleanText, hasContent, MOOD_LABELS, normalizeTag } from '../domain/text';
import { type Entry, type ISODate, type Mood, TEXT_HARD_LIMIT, TEXT_SOFT_LIMIT } from '../domain/types';
import { repo } from '../store';

const MOODS: { v: Mood; icon: LucideIcon }[] = [
  { v: 1, icon: Frown },
  { v: 2, icon: Annoyed },
  { v: 3, icon: Meh },
  { v: 4, icon: Smile },
  { v: 5, icon: Laugh },
];

/** Five large mood buttons. Tapping the selected one clears it. */
export function MoodRow(props: { value: Mood | undefined; onChange: (v: Mood | undefined) => void }) {
  return (
    <div className="jr-moods" role="group" aria-label="Mood">
      {MOODS.map(({ v, icon: Icon }) => (
        <button key={v} type="button" className="jr-mood" aria-pressed={props.value === v} aria-label={`Mood ${v}: ${MOOD_LABELS[v]}`} onClick={() => props.onChange(props.value === v ? undefined : v)}>
          <Icon aria-hidden="true" />
          <span>{MOOD_LABELS[v]}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * The one-line editor for a day: mood, the line, tags, Save. Mount it with a `key` that changes when the
 * stored entry changes (date + updatedAt) so it starts from what's saved.
 */
export function Editor(props: {
  date: ISODate;
  entry?: Entry;
  recentTags: string[];
  placeholder: string;
  autoFocus?: boolean;
  onSaved?: () => void;
}) {
  const { date, entry } = props;
  const [mood, setMood] = useState<Mood | undefined>(entry?.mood);
  const [text, setText] = useState(entry?.text ?? '');
  const [tags, setTags] = useState<string[]>(entry?.tags ?? []);
  const [adding, setAdding] = useState(false);
  const [tagText, setTagText] = useState('');
  const [busy, setBusy] = useState(false);

  const offered = [...props.recentTags, ...tags.filter((t) => !props.recentTags.includes(t))];
  const draft = { text: cleanText(text), mood, tags: cleanTags(tags) };
  const filled = hasContent(draft);
  const changed = !entry || entry.text !== draft.text || entry.mood !== draft.mood || entry.tags.join() !== draft.tags.join();
  const len = draft.text.length;

  const toggleTag = (t: string) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  const commitTag = () => {
    const t = normalizeTag(tagText);
    if (t) setTags((cur) => (cur.includes(t) ? cur : [...cur, t]));
    setTagText('');
    setAdding(false);
  };

  async function save() {
    if (busy || !changed || (!filled && !entry)) return;
    setBusy(true);
    try {
      const prev = await repo.saveEntry(date, draft);
      toast(filled ? (prev ? 'Entry updated' : 'Saved') : 'Entry cleared', { label: 'Undo', run: () => void repo.restoreEntry(date, prev) });
      props.onSaved?.();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack jr-editor">
      <MoodRow value={mood} onChange={setMood} />
      <div className="jr-line">
        <input
          className="input text"
          type="text"
          aria-label="One line about the day"
          placeholder={props.placeholder}
          value={text}
          maxLength={TEXT_HARD_LIMIT}
          enterKeyHint="done"
          autoComplete="off"
          autoCapitalize="sentences"
          autoFocus={props.autoFocus}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.currentTarget.blur();
              void save();
            }
          }}
        />
        {len > TEXT_SOFT_LIMIT - 40 && (
          <div className={`tiny num jr-count${len > TEXT_SOFT_LIMIT ? ' warn-text' : ' muted'}`}>
            {len} / {TEXT_SOFT_LIMIT}
            {len > TEXT_SOFT_LIMIT ? ' · one line is enough' : ''}
          </div>
        )}
      </div>
      <div className="s-chips jr-tags" role="group" aria-label="Tags">
        {offered.map((t) => (
          <button key={t} type="button" className="chip chip-btn" aria-pressed={tags.includes(t)} onClick={() => toggleTag(t)}>
            #{t}
          </button>
        ))}
        {adding ? (
          <input
            className="input text jr-tag-input"
            type="text"
            aria-label="New tag"
            placeholder="tag"
            value={tagText}
            enterKeyHint="done"
            autoComplete="off"
            autoCapitalize="none"
            autoFocus
            onChange={(e) => setTagText(e.target.value)}
            onBlur={commitTag}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') {
                setTagText('');
                setAdding(false);
              }
            }}
          />
        ) : (
          <button type="button" className="chip chip-btn jr-tag-add" onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" />
            Tag
          </button>
        )}
      </div>
      <button type="button" className="btn primary block" disabled={busy || !changed || (!filled && !entry)} onClick={() => void save()}>
        {entry ? (filled ? 'Update' : 'Clear entry') : 'Save'}
      </button>
    </div>
  );
}
