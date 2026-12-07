import { expect, test } from 'vitest';
import { detectRecurring } from './detect';
import { rec, tx } from './fixtures';

const spotify = ['2026-08-03', '2026-09-03', '2026-10-03', '2026-11-03'].map((d) => tx(d, -1099, 'subs', { payee: `SPOTIFY P${d.slice(5, 7)}` }));
const coffee = ['2026-11-01', '2026-11-04', '2026-11-20', '2026-12-01'].map((d) => tx(d, -320, 'coffee', { payee: 'Starbucks' }));

test('finds a monthly subscription, ignores irregular payees', () => {
  const s = detectRecurring([...spotify, ...coffee], [], '2026-11-20');
  expect(s).toHaveLength(1);
  expect(s[0]).toMatchObject({ key: 'spotify p', amount: -1099, cadence: 'monthly', nextDate: '2026-12-03', categoryId: 'subs', count: 4 });
});

test('skips tracked, dismissed and lapsed ones', () => {
  expect(detectRecurring(spotify, [rec('Spotify P', -1099, '2026-12-03')], '2026-11-20')).toEqual([]);
  expect(detectRecurring(spotify, [], '2026-11-20', ['spotify p'])).toEqual([]);
  expect(detectRecurring(spotify, [], '2027-03-01')).toEqual([]);
});

test('price changes within tolerance still match', () => {
  const t = [...spotify.slice(0, 3), tx('2026-11-03', -1199, 'subs', { payee: 'SPOTIFY P11' })];
  expect(detectRecurring(t, [], '2026-11-20')).toHaveLength(1);
});
