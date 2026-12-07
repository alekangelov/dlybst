import { describe, expect, test } from 'vitest';
import { cleanTags, cleanText, groupByMonth, hasContent, isMood, normalizeTag, recentTags, searchEntries, truncate } from './text';
import type { Entry } from './types';

const e = (date: string, text = '', tags: string[] = [], mood?: Entry['mood']): Entry => ({ date, text, tags, mood, updatedAt: 0 });

describe('cleanText', () => {
  test('collapses lines and whitespace', () => expect(cleanText('  a\n\nb\t c  ')).toBe('a b c'));
  test('empty stays empty', () => expect(cleanText('   \n')).toBe(''));
  test('caps very long text', () => expect(cleanText('x'.repeat(5000))).toHaveLength(1000));
});

describe('tags', () => {
  test('normalises', () => {
    expect(normalizeTag('#Work')).toBe('work');
    expect(normalizeTag('  Work Out ')).toBe('work-out');
    expect(normalizeTag('##')).toBe('');
    expect(normalizeTag('café!')).toBe('café');
    expect(normalizeTag('-a--b-')).toBe('a-b');
  });
  test('dedupes and drops empties', () => expect(cleanTags(['Gym', 'gym', '#gym', '', ' ', 'Family'])).toEqual(['gym', 'family']));
  test('recent tags newest first, unique, limited', () => {
    const list = [e('2026-12-01', '', ['work', 'gym']), e('2026-12-03', '', ['family']), e('2026-12-02', '', ['gym', 'tired'])];
    expect(recentTags(list)).toEqual(['family', 'gym', 'tired', 'work']);
    expect(recentTags(list, 2)).toEqual(['family', 'gym']);
    expect(recentTags([])).toEqual([]);
  });
});

test('isMood / hasContent', () => {
  expect([0, 1, 5, 6, '3', undefined].map(isMood)).toEqual([false, true, true, false, false, false]);
  expect(hasContent({ text: '  ' })).toBe(false);
  expect(hasContent({ text: '', mood: 3 })).toBe(true);
  expect(hasContent({ text: 'hi' })).toBe(true);
});

describe('searchEntries', () => {
  const list = [e('2026-12-01', 'Long run by the river', ['outdoors']), e('2026-12-02', 'Dinner with Mum', ['family']), e('2026-12-03', 'Deadline day', ['work', 'tired'])];
  test('empty query returns all', () => expect(searchEntries(list, '  ')).toHaveLength(3));
  test('matches text case-insensitively', () => expect(searchEntries(list, 'RIVER').map((x) => x.date)).toEqual(['2026-12-01']));
  test('matches tags', () => expect(searchEntries(list, 'fam').map((x) => x.date)).toEqual(['2026-12-02']));
  test('#tag only matches tags by prefix', () => {
    expect(searchEntries(list, '#ti').map((x) => x.date)).toEqual(['2026-12-03']);
    expect(searchEntries(list, '#river')).toEqual([]);
  });
  test('all words must match', () => {
    expect(searchEntries(list, 'deadline tired').map((x) => x.date)).toEqual(['2026-12-03']);
    expect(searchEntries(list, 'deadline family')).toEqual([]);
  });
});

test('groupByMonth: newest month and entry first', () => {
  const g = groupByMonth([e('2026-11-30'), e('2026-12-02'), e('2026-12-01'), e('2025-12-01')]);
  expect(g.map((x) => [x.key, x.label, x.entries.map((y) => y.date)])).toEqual([
    ['2026-12', 'December 2026', ['2026-12-02', '2026-12-01']],
    ['2026-11', 'November 2026', ['2026-11-30']],
    ['2025-12', 'December 2025', ['2025-12-01']],
  ]);
  expect(groupByMonth([])).toEqual([]);
});

test('truncate', () => {
  expect(truncate('short', 10)).toBe('short');
  expect(truncate('a fairly long line of text here', 16)).toBe('a fairly long…');
  expect(truncate('abcdefghijklmnop', 8)).toBe('abcdefg…');
});
