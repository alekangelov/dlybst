import { describe, expect, test } from 'vitest';
import { parseClip, parseQuery, payeeSuggestions } from './entry';
import { tx } from './fixtures';

describe('clipboard and links', () => {
  test.each([
    ['3.20;Starbucks', { amount: 320, payee: 'Starbucks' }],
    ['Starbucks;3,20', { amount: 320, payee: 'Starbucks' }],
    ['Starbucks €3.20', { amount: 320, payee: 'Starbucks' }],
    ['€ 12,50 LIDL', { amount: 1250, payee: 'LIDL' }],
    ['+1500 Salary', { amount: 150000, payee: 'Salary', income: true }],
    ['4.5', { amount: 450 }],
  ])('%s', (s, want) => expect(parseClip(s)).toEqual(want));
  test('no amount', () => expect(parseClip('hello')).toBeUndefined());
  test('query', () => {
    expect(parseQuery('?amount=3.20&payee=Starbucks&account=card')).toEqual({ amount: 320, payee: 'Starbucks', account: 'card' });
    expect(parseQuery('amount=-4,50')).toEqual({ amount: 450 });
    expect(parseQuery('amount=abc')).toEqual({});
  });
});

test('payee suggestions rank prefix, frequency, recency', () => {
  const txs = [tx('2026-12-01', -320, 'coffee', { payee: 'Starbucks' }), tx('2026-12-02', -350, 'coffee', { payee: 'Starbucks' }), tx('2026-12-03', -2000, 'food', { payee: 'Bistro Star' })];
  const s = payeeSuggestions(txs, 'star');
  expect(s.map((h) => h.payee)).toEqual(['Starbucks', 'Bistro Star']);
  expect(s[0]).toMatchObject({ count: 2, lastAmount: -350, categoryId: 'coffee' });
});

test('keypad', async () => {
  const { pressKey, keypadCents, centsToKeypad } = await import('./entry');
  const type = (keys: string[]) => keys.reduce((t, k) => pressKey(t, k as never), '');
  expect(type(['1', '2', '.', '5'])).toBe('12.5');
  expect(type(['.', '5'])).toBe('0.5');
  expect(type(['0', '0', '7'])).toBe('7');
  expect(type(['1', '.', '2', '3', '4'])).toBe('1.23');
  expect(type(['1', '.', '.', '2'])).toBe('1.2');
  expect(type(['1', '2', 'back'])).toBe('1');
  expect(keypadCents('12.5')).toBe(1250);
  expect(keypadCents('')).toBe(0);
  expect(centsToKeypad(-320)).toBe('3.20');
});

test('transfer category and grid order', async () => {
  const { transferCategory, orderCategories } = await import('./entry');
  const { cat } = await import('./fixtures');
  const cats = [cat('food', 'needs', 0, { order: 0 }), cat('fun', 'wants', 0, { order: 1 }), cat('savings', 'savings'), cat('investing', 'savings'), cat('debt', 'savings')];
  expect(transferCategory('savings', cats)).toBe('savings');
  expect(transferCategory('investment', cats)).toBe('investing');
  expect(transferCategory('loan', cats)).toBe('debt');
  expect(transferCategory('credit', cats)).toBeUndefined();
  expect(orderCategories(cats.slice(0, 2), ['fun']).map((c) => c.id)).toEqual(['fun', 'food']);
});

test('guessCategory: rules, exact payee, then contained payee', async () => {
  const { guessCategory } = await import('./entry');
  const txs = [tx('2026-12-01', -100, 'groceries', { payee: 'Lidl' }), tx('2026-12-02', -100, 'fuel', { payee: 'Lidl Fuel' })];
  expect(guessCategory('LIDL 123 BRATISLAVA', txs, [])).toBe('groceries');
  expect(guessCategory('LIDL FUEL 9', txs, [])).toBe('fuel');
  expect(guessCategory('Lidl', txs, [{ contains: 'lidl', categoryId: 'x' }])).toBe('x');
  expect(guessCategory('Tesco', txs, [])).toBeUndefined();
  expect(guessCategory('Lidlx', txs, [])).toBeUndefined();
});
