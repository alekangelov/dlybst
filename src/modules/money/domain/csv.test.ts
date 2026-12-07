import { describe, expect, test } from 'vitest';
import { applyRules, buildRows, detectDateFormat, detectDecimal, guessMapping, markDuplicates, parseCSV, parseDate } from './csv';

describe('csv', () => {
  test('parses quotes, semicolons, BOM, CRLF', () => {
    expect(parseCSV('﻿a;b;c\r\n1;"x;y";"he said ""hi"""\r\n\r\n')).toEqual([['a', 'b', 'c'], ['1', 'x;y', 'he said "hi"']]);
  });
  test('date formats', () => {
    expect(parseDate('07.12.2026', 'DD.MM.YYYY')).toBe('2026-12-07');
    expect(parseDate('2026-12-07 10:22:01', 'YYYY-MM-DD')).toBe('2026-12-07');
    expect(parseDate('31/02/2026', 'DD/MM/YYYY')).toBeUndefined();
    expect(detectDateFormat(['12/07/2026', '12/25/2026'])).toBe('MM/DD/YYYY');
    expect(detectDateFormat(['07/12/2026', '25/12/2026'])).toBe('DD/MM/YYYY');
    expect(detectDateFormat(['07/12/2026'])).toBe('DD/MM/YYYY');
  });
  test('decimal detection', () => {
    expect(detectDecimal(['-12,50', '1.234,00'])).toBe(',');
    expect(detectDecimal(['-12.50', '1,234.00'])).toBe('.');
  });
  test('Revolut-like export maps itself', () => {
    const rows = parseCSV(`Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance
CARD_PAYMENT,Current,2026-12-01 10:00:00,2026-12-02 10:00:00,Lidl,-23.40,0.00,EUR,COMPLETED,100.00
TOPUP,Current,2026-12-03 10:00:00,2026-12-03 10:00:00,Salary,2500.00,0.00,EUR,COMPLETED,2600.00`);
    const m = guessMapping(rows)!;
    expect(m).toMatchObject({ date: 2, amount: 5, payee: 4, hasHeader: true, dateFormat: 'YYYY-MM-DD', decimal: '.' });
    const b = buildRows(rows, m);
    expect(b.rows.map((r) => [r.date, r.amount, r.payee])).toEqual([['2026-12-01', -2340, 'Lidl'], ['2026-12-03', 250000, 'Salary']]);
  });
  test('Slovak-style export with debit/credit columns and comma decimals', () => {
    const rows = parseCSV(`Dátum;Popis;Výdaj;Príjem
01.12.2026;LIDL 123 BRATISLAVA;23,40;
03.12.2026;Výplata;;2 500,00`);
    const m = guessMapping(rows)!;
    expect(m).toMatchObject({ date: 0, debit: 2, credit: 3, payee: 1, decimal: ',', dateFormat: 'DD.MM.YYYY' });
    expect(buildRows(rows, m).rows.map((r) => r.amount)).toEqual([-2340, 250000]);
  });
  test('duplicates respect counts', () => {
    const rows = buildRows([['2026-12-01', '-3.20', 'Coffee'], ['2026-12-01', '-3.20', 'Coffee']], { date: 0, amount: 1, payee: 2, hasHeader: false, dateFormat: 'YYYY-MM-DD', decimal: '.' }).rows;
    expect(markDuplicates(rows, ['2026-12-01|-320|coffee'])).toEqual([true, false]);
  });
  test('rules: longest match wins', () => {
    const rules = [{ id: '1', contains: 'lidl', categoryId: 'groceries' }, { id: '2', contains: 'lidl fuel', categoryId: 'car' }];
    expect(applyRules('LIDL 123 BRATISLAVA', rules)).toBe('groceries');
    expect(applyRules('Lidl Fuel 9', rules)).toBe('car');
    expect(applyRules('Tesco', rules)).toBeUndefined();
  });
});
