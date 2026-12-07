import { toISO, type ISODate } from '../../../core/dates';
import { validDuration } from '../domain/sleep';
import { DEFAULT_SETTINGS, type Nap, type Night, type SleepSettings } from '../domain/types';
import { TABLES, type SleepDB } from './schema';

export const uid = () => crypto.randomUUID();

export interface NightInput {
  /** Set when editing an existing night. */
  id?: string;
  date: ISODate;
  bedAt: number;
  wakeAt: number;
  quality?: number;
}

export type Repo = ReturnType<typeof makeRepo>;

export function makeRepo(db: SleepDB) {
  async function ensureSeeded(): Promise<void> {
    await db.transaction('rw', db.settings, async () => {
      if (!(await db.settings.get('main'))) await db.settings.put({ ...DEFAULT_SETTINGS });
    });
  }

  async function settings(): Promise<SleepSettings> {
    return (await db.settings.get('main')) ?? { ...DEFAULT_SETTINGS };
  }

  async function updateSettings(patch: Partial<Omit<SleepSettings, 'id'>>): Promise<void> {
    const s = await settings();
    await db.settings.put({ ...s, ...patch, id: 'main' });
  }

  /** Short setup: target and latency (both optional, "Skip" keeps the defaults). */
  const finishSetup = (patch: Partial<Pick<SleepSettings, 'targetMin' | 'latencyMin'>> = {}) => updateSettings({ ...patch, onboarded: true });

  /**
   * Saves a night. One night per wake date: logging a date that already has one replaces it
   * (keeping its id), and moving a night onto another night's date replaces that one.
   * Returns what was overwritten so the caller can offer Undo.
   */
  async function saveNight(input: NightInput, now = Date.now()): Promise<{ night: Night; replaced: Night[] }> {
    if (!validDuration((input.wakeAt - input.bedAt) / 60_000)) throw new Error('Bed and wake times don’t make a night');
    if (input.quality !== undefined && (!Number.isInteger(input.quality) || input.quality < 1 || input.quality > 5)) throw new Error('Quality is 1 to 5');
    return db.transaction('rw', db.nights, async () => {
      const sameDay = await db.nights.where('date').equals(input.date).toArray();
      const prev = input.id ? await db.nights.get(input.id) : sameDay[0];
      const night: Night = {
        id: prev?.id ?? input.id ?? uid(),
        date: input.date,
        bedAt: input.bedAt,
        wakeAt: input.wakeAt,
        createdAt: prev?.createdAt ?? now,
        ...(input.quality !== undefined ? { quality: input.quality } : {}),
      };
      const replaced = sameDay.filter((n) => n.id !== night.id);
      if (replaced.length) await db.nights.bulkDelete(replaced.map((n) => n.id));
      await db.nights.put(night);
      return { night, replaced: prev && prev.id === night.id ? [prev, ...replaced] : replaced };
    });
  }

  async function deleteNight(id: string): Promise<Night | undefined> {
    const n = await db.nights.get(id);
    if (n) await db.nights.delete(id);
    return n;
  }

  /** Puts rows back exactly (Undo). Removes `drop` first (the row that replaced them). */
  async function restoreNights(rows: Night[], drop?: string): Promise<void> {
    await db.transaction('rw', db.nights, async () => {
      if (drop) await db.nights.delete(drop);
      await db.nights.bulkPut(rows);
    });
  }

  /** Reverts a saveNight(): the new row goes, whatever it overwrote comes back. */
  async function undoSave(r: { night: Night; replaced: Night[] }): Promise<void> {
    await restoreNights(r.replaced, r.replaced.some((n) => n.id === r.night.id) ? undefined : r.night.id);
  }

  /** Total nap minutes on a day. */
  async function napMinutes(date: ISODate): Promise<number> {
    return (await db.naps.where('date').equals(date).toArray()).reduce((a, n) => a + n.minutes, 0);
  }

  /** Sets the day's nap total (0 removes it). */
  async function setNap(date: ISODate, minutes: number, now = Date.now()): Promise<void> {
    await db.transaction('rw', db.naps, async () => {
      await db.naps.where('date').equals(date).delete();
      const m = Math.round(minutes);
      if (m > 0) await db.naps.put({ id: uid(), date, minutes: m, createdAt: now } satisfies Nap);
    });
  }

  async function wipe(): Promise<void> {
    await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
      for (const t of TABLES) await db.table(t).clear();
    });
    await ensureSeeded();
  }

  /** About ten weeks of believable nights ending today. */
  async function loadDemo(day = toISO(new Date()), now = Date.now()): Promise<void> {
    const { demoData } = await import('./demo');
    const d = demoData(day, now);
    await ensureSeeded();
    await db.transaction('rw', [db.settings, db.nights, db.naps], async () => {
      await db.nights.bulkPut(d.nights);
      await db.naps.bulkPut(d.naps);
      await db.settings.update('main', { onboarded: true, targetMin: 465 });
    });
  }

  return { db, ensureSeeded, settings, updateSettings, finishSetup, saveNight, deleteNight, restoreNights, undoSave, napMinutes, setNap, wipe, loadDemo };
}
