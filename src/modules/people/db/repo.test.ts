import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, test } from 'vitest';
import { derive } from '../domain/derive';
import { makeRepo, type Repo } from './repo';
import { createDb } from './schema';

let repo: Repo;
let n = 0;

beforeEach(async () => {
  repo = makeRepo(createDb(`test-${n++}`));
  await repo.ensureSeeded();
});

describe('settings', () => {
  test('seeds once, idempotent', async () => {
    await repo.updateSettings({ birthdayLeadDays: 3 });
    await repo.ensureSeeded();
    expect(await repo.settings()).toEqual({ id: 'main', onboarded: false, birthdayLeadDays: 3 });
  });
  test('setup adds named people and marks onboarded', async () => {
    await repo.completeSetup([{ name: ' Mom ', cadenceDays: 7 }, { name: '', cadenceDays: 14 }, { name: 'Dad', cadenceDays: 14 }]);
    const people = await repo.db.people.toArray();
    expect(people.map((p) => p.name).sort()).toEqual(['Dad', 'Mom']);
    expect((await repo.settings()).onboarded).toBe(true);
  });
});

describe('people', () => {
  test('add, update clears empty optionals, gifts', async () => {
    const p = await repo.addPerson({ name: 'Anna', cadenceDays: 13.6, birthday: '12-11', notes: 'hi' });
    expect(p.cadenceDays).toBe(14);
    await repo.updatePerson(p.id, { birthday: '', notes: '' });
    let got = await repo.db.people.get(p.id);
    expect(got?.birthday).toBeUndefined();
    expect(got?.notes).toBeUndefined();
    await repo.addGift(p.id, ' Book ');
    await repo.addGift(p.id, '  ');
    await repo.addGift(p.id, 'Scarf');
    await repo.removeGift(p.id, 0);
    got = await repo.db.people.get(p.id);
    expect(got?.gifts).toEqual(['Scarf']);
    await repo.archivePerson(p.id);
    expect((await repo.db.people.get(p.id))?.archived).toBe(true);
    await repo.archivePerson(p.id, false);
    expect((await repo.db.people.get(p.id))?.archived).toBeUndefined();
  });
  test('blank name refused', async () => {
    await expect(repo.addPerson({ name: '  ', cadenceDays: 7 })).rejects.toThrow();
  });
  test('delete removes history; restore brings it back', async () => {
    const p = await repo.addPerson({ name: 'Tom', cadenceDays: 30 });
    const other = await repo.addPerson({ name: 'Lea', cadenceDays: 30 });
    await repo.logContact(p.id, 'call', '2026-12-01');
    await repo.logContact(other.id, 'text', '2026-12-02');
    const removed = await repo.deletePerson(p.id);
    expect(removed.contacts).toHaveLength(1);
    expect(await repo.db.contacts.count()).toBe(1);
    await repo.restore(removed);
    expect(await repo.db.people.count()).toBe(2);
    expect(await repo.db.contacts.count()).toBe(2);
  });
});

describe('contacts', () => {
  test('log and undo', async () => {
    const p = await repo.addPerson({ name: 'Mom', cadenceDays: 7 });
    const c = await repo.logContact(p.id, 'met', '2026-12-07', '  ');
    expect(c).toMatchObject({ personId: p.id, kind: 'met', date: '2026-12-07' });
    expect(c.note).toBeUndefined();
    await repo.deleteContact(c.id);
    expect(await repo.db.contacts.count()).toBe(0);
  });
});

describe('demo and wipe', () => {
  test('demo: onboarded, 8 people, one overdue, birthday in 4 days, ~70 days of history', async () => {
    const today = '2026-12-07';
    await repo.loadDemo(today, new Date(2026, 11, 7, 20).getTime());
    const s = await repo.settings();
    expect(s.onboarded).toBe(true);
    const people = await repo.db.people.toArray();
    const log = await repo.db.contacts.toArray();
    expect(people).toHaveLength(8);
    const m = derive(s, people, log, today);
    expect(m.queue.map((x) => x.person.name)).toEqual(['Grandma']);
    expect(m.birthdays.map((b) => [b.person.name, b.inDays])).toEqual([['Anna', 4]]);
    expect(m.headline.hero).toBe('Call Grandma');
    expect(log.map((c) => c.date).sort()[0]! <= '2026-10-05').toBe(true);
    expect(log.length).toBeGreaterThan(35);
    expect(log.every((c) => c.date <= today)).toBe(true);
    expect(m.milestones.find((x) => x.id === 'birthday')?.unlocked).toBe(true);
    // Deterministic
    await repo.loadDemo(today, new Date(2026, 11, 7, 20).getTime());
    expect(await repo.db.contacts.count()).toBe(log.length);
  });
  test('wipe clears and reseeds', async () => {
    await repo.loadDemo('2026-12-07');
    await repo.wipe();
    expect(await repo.db.people.count()).toBe(0);
    expect(await repo.db.contacts.count()).toBe(0);
    expect((await repo.settings()).onboarded).toBe(false);
  });
});
