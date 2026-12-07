import { toISO, type ISODate } from '../../../core/dates';
import type { Contact, ContactKind, Person } from '../domain/types';
import { TABLES, type PeopleDB, type PeopleSettings } from './schema';

export const uid = () => crypto.randomUUID();
const today = () => toISO(new Date());

export const defaultSettings = (): PeopleSettings => ({ id: 'main', onboarded: false, birthdayLeadDays: 7 });

export interface NewPerson {
  name: string;
  cadenceDays: number;
  birthday?: string;
  notes?: string;
  gifts?: string[];
}

export type Repo = ReturnType<typeof makeRepo>;

export function makeRepo(db: PeopleDB) {
  async function ensureSeeded(): Promise<void> {
    if (await db.settings.get('main')) return;
    await db.settings.put(defaultSettings());
  }

  async function settings(): Promise<PeopleSettings> {
    return (await db.settings.get('main')) ?? defaultSettings();
  }

  async function updateSettings(patch: Partial<Omit<PeopleSettings, 'id'>>): Promise<void> {
    await ensureSeeded();
    await db.settings.update('main', patch);
  }

  // ---------- people ----------

  async function addPerson(input: NewPerson, now = Date.now()): Promise<Person> {
    const name = input.name.trim();
    if (!name) throw new Error('Name is required');
    const p: Person = {
      id: uid(),
      name,
      cadenceDays: Math.max(1, Math.round(input.cadenceDays)),
      gifts: input.gifts ?? [],
      createdAt: now,
      ...(input.birthday ? { birthday: input.birthday } : {}),
      ...(input.notes ? { notes: input.notes } : {}),
    };
    await db.people.add(p);
    return p;
  }

  async function updatePerson(id: string, patch: Partial<Omit<Person, 'id' | 'createdAt'>>): Promise<void> {
    const p = await db.people.get(id);
    if (!p) return;
    const next: Person = { ...p, ...patch };
    if (patch.cadenceDays !== undefined) next.cadenceDays = Math.max(1, Math.round(patch.cadenceDays));
    // Empty optional fields are removed rather than stored as "".
    if (!next.birthday) delete next.birthday;
    if (!next.notes) delete next.notes;
    if (!next.archived) delete next.archived;
    await db.people.put(next);
  }

  const archivePerson = (id: string, archived = true) => updatePerson(id, { archived });

  async function addGift(id: string, idea: string): Promise<void> {
    const p = await db.people.get(id);
    const v = idea.trim();
    if (!p || !v) return;
    await db.people.update(id, { gifts: [...p.gifts, v] });
  }

  async function removeGift(id: string, index: number): Promise<void> {
    const p = await db.people.get(id);
    if (!p) return;
    await db.people.update(id, { gifts: p.gifts.filter((_, i) => i !== index) });
  }

  /** Deletes a person and their history. Returns what was removed (for Undo). */
  async function deletePerson(id: string): Promise<{ person?: Person; contacts: Contact[] }> {
    return db.transaction('rw', db.people, db.contacts, async () => {
      const person = await db.people.get(id);
      const contacts = await db.contacts.where('personId').equals(id).toArray();
      await db.contacts.bulkDelete(contacts.map((c) => c.id));
      await db.people.delete(id);
      return { ...(person ? { person } : {}), contacts };
    });
  }

  async function restore(removed: { person?: Person; contacts: Contact[] }): Promise<void> {
    await db.transaction('rw', db.people, db.contacts, async () => {
      if (removed.person) await db.people.put(removed.person);
      await db.contacts.bulkPut(removed.contacts);
    });
  }

  // ---------- contacts ----------

  async function logContact(personId: string, kind: ContactKind, date: ISODate = today(), note?: string, now = Date.now()): Promise<Contact> {
    const c: Contact = { id: uid(), personId, date, kind, createdAt: now, ...(note?.trim() ? { note: note.trim() } : {}) };
    await db.contacts.add(c);
    return c;
  }

  const deleteContact = (id: string) => db.contacts.delete(id);

  // ---------- setup ----------

  /** First-run: add up to a few people and mark the module set up. Blank names are skipped. */
  async function completeSetup(people: NewPerson[], now = Date.now()): Promise<void> {
    await db.transaction('rw', db.people, db.settings, async () => {
      for (const p of people) if (p.name.trim()) await addPerson(p, now);
      await updateSettings({ onboarded: true });
    });
  }

  // ---------- data ----------

  async function wipe(): Promise<void> {
    await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
      for (const t of TABLES) await db.table(t).clear();
    });
    await ensureSeeded();
  }

  /** About 70 days of believable history ending `day`. */
  async function loadDemo(day = today(), now = Date.now()): Promise<void> {
    const { demoData } = await import('./demo');
    const d = demoData(day, now);
    await ensureSeeded();
    await db.transaction('rw', db.people, db.contacts, db.settings, async () => {
      await db.people.bulkPut(d.people);
      await db.contacts.bulkPut(d.contacts);
      await db.settings.update('main', { onboarded: true });
    });
  }

  return {
    db,
    ensureSeeded,
    settings,
    updateSettings,
    addPerson,
    updatePerson,
    archivePerson,
    addGift,
    removeGift,
    deletePerson,
    restore,
    logContact,
    deleteContact,
    completeSetup,
    wipe,
    loadDemo,
  };
}
