import { describe, expect, test } from 'vitest';
import { Money } from './money';

describe('Money.parse', () => {
  test.each([
    ['12,50', 1250], ['12.50', 1250], ['12.5', 1250], ['12', 1200], ['0,99', 99],
    ['1.234,56', 123456], ['1,234.56', 123456], ['1 234,56', 123456], ['€3.20', 320],
    ['-3,20', -320], ['−3.20', -320], ['3.20-', -320], ['(5.00)', -500], ['+1500', 150000],
    ['1.234.567', 123456700], ['12.345', 1235], ['.5', 50], ['3.20 EUR', 320],
  ])('%s → %i', (s, v) => expect(Money.parse(s)).toBe(v));
  test.each(['', 'abc', '-', '12a', '..'])('rejects %j', (s) => expect(Money.parse(s)).toBeUndefined());
  test('parseWith knows the decimal separator', () => {
    expect(Money.parseWith('1.234', ',')).toBe(123400);
    expect(Money.parseWith('1,234', '.')).toBe(123400);
    expect(Money.parseWith('-12,30', ',')).toBe(-1230);
  });
});

describe('Money.format', () => {
  test('basic', () => {
    expect(Money.format(123456)).toBe('€1,234.56');
    expect(Money.format(-320)).toBe('−€3.20');
    expect(Money.format(320, 'EUR', { sign: true })).toBe('+€3.20');
    expect(Money.format(1200, 'EUR', { whole: true })).toBe('€12');
    expect(Money.format(1250, 'EUR', { whole: true })).toBe('€12.50');
    expect(Money.format(1250, 'EUR', { whole: 'always' })).toBe('€13');
    expect(Money.format(150000000, 'EUR', { compact: true })).toBe('€1.5M');
    expect(Money.format(2500000, 'EUR', { compact: true })).toBe('€25k');
    expect(Money.format(1000, 'CZK')).toBe('10.00 Kč');
  });
  test('round half away from zero', () => {
    expect(Money.round(2.5)).toBe(3);
    expect(Money.round(-2.5)).toBe(-3);
    expect(Money.round(0.1 + 0.2)).toBe(0);
  });
  test('toInput round-trips', () => {
    for (const c of [0, 5, 1250, 1200, -320]) expect(Money.parse(Money.toInput(c))).toBe(c);
  });
});
