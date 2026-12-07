import { describe, expect, it } from 'vitest';
import { clean, moduleBase, splitHash } from './router';

describe('router', () => {
  it('maps module paths under life/<id>', () => {
    const b = moduleBase('money', { add: 'add/expense', today: '' });
    expect(b.to('')).toBe('life/money');
    expect(b.to('budget/x')).toBe('life/money/budget/x');
    expect(b.to('settings')).toBe('life/money/settings');
    expect(b.to('add')).toBe('add/expense');
    expect(b.to('add?amount=3')).toBe('add/expense?amount=3');
    expect(b.to('wishlist?name=&amount=3')).toBe('life/money/wishlist?name=&amount=3');
    expect(b.to('?x=1')).toBe('life/money?x=1');
  });
  it('splits and cleans hashes', () => {
    expect(clean(splitHash('#/life/money/add?amount=3'))).toEqual(['life', 'money', 'add']);
    expect(splitHash('#/')).toEqual([]);
  });
});
