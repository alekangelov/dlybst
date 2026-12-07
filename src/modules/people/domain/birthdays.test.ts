import { describe, expect, test } from 'vitest';
import { birthdayInput, birthdayLabel, nearBirthday, nextBirthday, normaliseBirthday, parseBirthday, upcomingBirthdays } from './birthdays';
import { person } from './fixtures';

describe('parse', () => {
  test('MM-DD and YYYY-MM-DD', () => {
    expect(parseBirthday('03-04')).toEqual({ month: 3, day: 4 });
    expect(parseBirthday('1961-03-04')).toEqual({ month: 3, day: 4, year: 1961 });
  });
  test('rejects junk and impossible days', () => {
    for (const s of [undefined, '', '13-01', '04-31', '00-10', '2023-02-29', 'abc', '3-4']) expect(parseBirthday(s)).toBeUndefined();
    expect(parseBirthday('02-29')).toEqual({ month: 2, day: 29 });
    expect(parseBirthday('2000-02-29')).toEqual({ month: 2, day: 29, year: 2000 });
  });
  test('normalises day-first input', () => {
    expect(normaliseBirthday('4.3.1990')).toBe('1990-03-04');
    expect(normaliseBirthday('4/3')).toBe('03-04');
    expect(normaliseBirthday('03-04')).toBe('03-04');
    expect(normaliseBirthday('31.4.')).toBeUndefined();
    expect(normaliseBirthday('  ')).toBeUndefined();
  });
  test('input form round-trips', () => {
    expect(birthdayInput('1990-03-04')).toBe('4.3.1990');
    expect(birthdayInput('03-04')).toBe('4.3.');
    expect(normaliseBirthday(birthdayInput('1990-03-04'))).toBe('1990-03-04');
    expect(normaliseBirthday(birthdayInput('02-29'))).toBe('02-29');
    expect(birthdayInput(undefined)).toBe('');
  });
  test('label', () => {
    expect(birthdayLabel('1961-03-04')).toBe('4 Mar 1961');
    expect(birthdayLabel('12-25')).toBe('25 Dec');
    expect(birthdayLabel(undefined)).toBe('');
  });
});

describe('next birthday', () => {
  test('later this year, with age', () => {
    expect(nextBirthday('1990-12-11', '2026-12-07')).toEqual({ date: '2026-12-11', inDays: 4, turns: 36 });
  });
  test('today is 0', () => {
    expect(nextBirthday('12-07', '2026-12-07')).toEqual({ date: '2026-12-07', inDays: 0 });
  });
  test('wraps Dec → Jan', () => {
    expect(nextBirthday('1980-01-02', '2026-12-30')).toEqual({ date: '2027-01-02', inDays: 3, turns: 47 });
  });
  test('Feb 29 → Feb 28 in non-leap years, Feb 29 in leap years', () => {
    expect(nextBirthday('2000-02-29', '2027-02-20')).toEqual({ date: '2027-02-28', inDays: 8, turns: 27 });
    expect(nextBirthday('02-29', '2028-02-20')?.date).toBe('2028-02-29');
    // After Feb 28 in a non-leap year, the next one is in the following (leap) year.
    expect(nextBirthday('02-29', '2027-03-01')?.date).toBe('2028-02-29');
  });
  test('future birth year gives no age', () => {
    expect(nextBirthday('2030-05-01', '2026-12-07')?.turns).toBeUndefined();
  });
});

describe('upcoming', () => {
  const people = [
    person('anna', 14, '2026-01-01', { birthday: '1994-12-11' }),
    person('bob', 14, '2026-01-01', { birthday: '12-07' }),
    person('cy', 14, '2026-01-01', { birthday: '12-15' }),
    person('dee', 14, '2026-01-01', { birthday: '12-11', archived: true }),
    person('eve', 14, '2026-01-01'),
  ];
  test('within lead days, soonest first, archived left out', () => {
    expect(upcomingBirthdays(people, '2026-12-07', 7).map((b) => [b.person.id, b.inDays])).toEqual([['bob', 0], ['anna', 4]]);
    expect(upcomingBirthdays(people, '2026-12-07', 8).map((b) => b.person.id)).toEqual(['bob', 'anna', 'cy']);
    expect(upcomingBirthdays(people, '2026-12-07', 0).map((b) => b.person.id)).toEqual(['bob']);
  });
  test('year wrap within lead', () => {
    expect(upcomingBirthdays([person('ny', 7, '2026-01-01', { birthday: '01-01' })], '2026-12-28', 7)[0]?.inDays).toBe(4);
  });
});

describe('near birthday', () => {
  test('within a day either side, across the year boundary', () => {
    expect(nearBirthday('03-04', '2026-03-04')).toBe(true);
    expect(nearBirthday('03-04', '2026-03-05')).toBe(true);
    expect(nearBirthday('03-04', '2026-03-06')).toBe(false);
    expect(nearBirthday('12-31', '2027-01-01')).toBe(true);
    expect(nearBirthday('02-29', '2027-02-28')).toBe(true);
    expect(nearBirthday(undefined, '2027-02-28')).toBe(false);
  });
});
