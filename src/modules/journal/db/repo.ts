import { toISO } from '../../../core/dates';
import { cleanTags, cleanText, hasContent, isMood } from '../domain/text';
import type { Entry, ISODate, JournalSettings, Mood } from '../domain/types';
import { type JournalDB, TABLES } from './schema';

const today = () => toISO(new Date());

export const defaultSettings = (): JournalSettings => ({ id: 'main', onboarded: false, prompts: true });

export interface EntryDraft {
  text: string;
  mood?: Mood;
  tags: string[];
}

export type Repo = ReturnType<typeof makeRepo>;

export function makeRepo(db: JournalDB) {
  async function ensureSeeded(): Promise<void> {
    if (await db.settings.get('main')) return;
    await db.settings.put(defaultSettings());
  }

  async function settings(): Promise<JournalSettings> {
    return (await db.settings.get('main')) ?? defaultSettings();
  }

  async function updateSettings(patch: Partial<Omit<JournalSettings, 'id'>>): Promise<void> {
    await db.settings.put({ ...(await settings()), ...patch, id: 'main' });
  }

  /**
   * Writes the entry for `date` (one per day: writing again replaces it). An empty draft (no text, no mood)
   * deletes the day. Marks the journal onboarded. Returns the previous entry, for Undo.
   */
  async function saveEntry(date: ISODate, draft: EntryDraft, now = Date.now()): Promise<Entry | undefined> {
    return db.transaction('rw', db.entries, db.settings, async () => {
      const prev = await db.entries.get(date);
      const text = cleanText(draft.text);
      const mood = isMood(draft.mood) ? draft.mood : undefined;
      if (!hasContent({ text, mood })) {
        if (prev) await db.entries.delete(date);
        return prev;
      }
      const entry: Entry = { date, text, tags: cleanTags(draft.tags), updatedAt: now, ...(mood ? { mood } : {}) };
      await db.entries.put(entry);
      const s = await settings();
      if (!s.onboarded) await db.settings.put({ ...s, onboarded: true });
      return prev;
    });
  }

  /** Puts a day back the way it was (Undo): the previous entry, or nothing. */
  async function restoreEntry(date: ISODate, prev: Entry | undefined): Promise<void> {
    if (prev) await db.entries.put(prev);
    else await db.entries.delete(date);
  }

  async function deleteEntry(date: ISODate): Promise<Entry | undefined> {
    const prev = await db.entries.get(date);
    await db.entries.delete(date);
    return prev;
  }

  async function wipe(): Promise<void> {
    await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
      for (const t of TABLES) await db.table(t).clear();
    });
    await ensureSeeded();
  }

  /** ~70 days of believable entries (replaces existing ones on the same days). */
  async function loadDemo(day = today(), now = Date.now()): Promise<void> {
    const { demoEntries } = await import('./demo');
    await ensureSeeded();
    await db.transaction('rw', db.entries, db.settings, async () => {
      await db.entries.bulkPut(demoEntries(day, now));
      await db.settings.put({ ...(await settings()), onboarded: true });
    });
  }

  return { db, ensureSeeded, settings, updateSettings, saveEntry, restoreEntry, deleteEntry, wipe, loadDemo };
}
