import { type ISODate, toISO } from '../../../core/dates';
import { anchorFor, doneNext, newItem, type Next, skipNext } from '../domain/items';
import type { Action, HomeSettings, Item, ItemDraft, LogEntry } from '../domain/types';
import { demoData } from './demo';
import { type HomeDB, TABLES } from './schema';

export const uid = () => crypto.randomUUID();
const todayISO = () => toISO(new Date());

export type ItemPatch = Partial<Omit<ItemDraft, 'name'>> & { name?: string; active?: boolean };

/** What an undo needs: the entry to remove and the item as it was. */
export interface Resolved {
  entry: LogEntry;
  prev: Item;
}

export type Repo = ReturnType<typeof makeRepo>;

/** Applies a patch; keys set to undefined are removed (e.g. `every: undefined` makes it a one-off). Re-anchors on date/cadence changes. */
export function patchItem(it: Item, patch: ItemPatch): Item {
  const next: Record<string, unknown> = { ...it };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete next[k];
    else next[k] = v;
  }
  const out = next as unknown as Item;
  if (typeof patch.name === 'string') out.name = patch.name.trim() || it.name;
  if (typeof out.notes === 'string' && !out.notes.trim()) delete out.notes;
  if (!out.every) delete out.fromDone;
  if ('every' in patch || 'nextDate' in patch) {
    const a = anchorFor(out.every, out.nextDate);
    if (a === undefined) delete out.anchorDay;
    else out.anchorDay = a;
  }
  return out;
}

export function makeRepo(db: HomeDB) {
  async function ensureSeeded(): Promise<void> {
    if (await db.settings.get('main')) return;
    await db.settings.put({ id: 'main', onboarded: false });
  }

  async function settings(): Promise<HomeSettings> {
    await ensureSeeded();
    return (await db.settings.get('main'))!;
  }

  const setOnboarded = async (onboarded = true) => {
    await ensureSeeded();
    await db.settings.update('main', { onboarded });
  };

  async function addItem(d: ItemDraft, now = Date.now()): Promise<Item> {
    const it = newItem(d, uid(), now);
    await db.items.add(it);
    return it;
  }

  async function updateItem(id: string, patch: ItemPatch): Promise<Item | undefined> {
    const it = await db.items.get(id);
    if (!it) return undefined;
    const next = patchItem(it, patch);
    await db.items.put(next);
    return next;
  }

  async function deleteItem(id: string): Promise<void> {
    await db.transaction('rw', db.items, db.log, async () => {
      await db.items.delete(id);
      await db.log.where('itemId').equals(id).delete();
    });
  }

  async function resolve(id: string, action: Action, today: ISODate, now: number): Promise<Resolved | undefined> {
    return db.transaction('rw', db.items, db.log, async () => {
      const prev = await db.items.get(id);
      if (!prev || !prev.active) return undefined;
      const n: Next | undefined = action === 'done' ? doneNext(prev, today) : skipNext(prev, today);
      if (!n) return undefined;
      const entry: LogEntry = { id: uid(), itemId: id, date: today, action, due: prev.nextDate, createdAt: now };
      const next: Item = { ...prev, nextDate: n.nextDate, active: n.active };
      if (n.anchorDay === undefined) delete next.anchorDay;
      else next.anchorDay = n.anchorDay;
      await db.items.put(next);
      await db.log.add(entry);
      return { entry, prev };
    });
  }

  /** Marks the item done today and moves it on (or retires a one-off). */
  const done = (id: string, today = todayISO(), now = Date.now()) => resolve(id, 'done', today, now);
  /** Skips this occurrence. Undefined for one-offs. */
  const skip = (id: string, today = todayISO(), now = Date.now()) => resolve(id, 'skip', today, now);

  async function undo(r: Resolved): Promise<void> {
    await db.transaction('rw', db.items, db.log, async () => {
      await db.log.delete(r.entry.id);
      if (await db.items.get(r.prev.id)) await db.items.put(r.prev);
    });
  }

  const deleteEntry = (id: string) => db.log.delete(id);

  /** Setup: adds the picked items and marks the module set up. */
  async function completeSetup(drafts: ItemDraft[], now = Date.now()): Promise<void> {
    await ensureSeeded();
    await db.transaction('rw', db.items, db.settings, async () => {
      await db.items.bulkAdd(drafts.map((d) => newItem(d, uid(), now)));
      await db.settings.update('main', { onboarded: true });
    });
  }

  async function wipe(): Promise<void> {
    await db.transaction('rw', db.tables, async () => {
      for (const t of TABLES) await db.table(t).clear();
    });
    await ensureSeeded();
  }

  async function loadDemo(today = todayISO(), now = Date.now()): Promise<void> {
    const { items, log } = demoData(today, now);
    await db.transaction('rw', db.tables, async () => {
      for (const t of TABLES) await db.table(t).clear();
      await db.items.bulkAdd(items);
      await db.log.bulkAdd(log);
      await db.settings.put({ id: 'main', onboarded: true });
    });
  }

  return { db, ensureSeeded, settings, setOnboarded, addItem, updateItem, deleteItem, done, skip, undo, deleteEntry, completeSetup, wipe, loadDemo };
}
