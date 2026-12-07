import { isISODate, type ISODate } from './dates';
import { normPayee } from './ledger';
import { Money, type Cents } from './money';
import type { Rule } from './types';

/** RFC 4180-ish parser with delimiter sniffing (, ; tab |). Strips a BOM, skips blank lines. */
export function parseCSV(text: string): string[][] {
  const src = text.replace(/^﻿/, '');
  const delim = sniffDelimiter(src);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (q) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = false;
      } else cell += ch;
    } else if (ch === '"' && cell === '') q = true;
    else if (ch === delim) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((c) => c.trim() !== '')) rows.push(row.map((c) => c.trim()));
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row.map((c) => c.trim()));
  return rows;
}

function sniffDelimiter(src: string): string {
  const lines = src.split(/\r?\n/).filter((l) => l.trim()).slice(0, 5);
  let best = ',';
  let bestScore = -1;
  for (const d of [',', ';', '\t', '|']) {
    const counts = lines.map((l) => countOutsideQuotes(l, d));
    const min = Math.min(...counts);
    const consistent = counts.every((c) => c === counts[0]);
    const score = min * (consistent ? 2 : 1);
    if (score > bestScore) [best, bestScore] = [d, score];
  }
  return best;
}

function countOutsideQuotes(line: string, d: string): number {
  let n = 0;
  let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === d && !q) n++;
  }
  return n;
}

export type DateFormat = 'YYYY-MM-DD' | 'DD.MM.YYYY' | 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'DD-MM-YYYY' | 'YYYY/MM/DD';
export const DATE_FORMATS: DateFormat[] = ['YYYY-MM-DD', 'DD.MM.YYYY', 'DD/MM/YYYY', 'MM/DD/YYYY', 'DD-MM-YYYY', 'YYYY/MM/DD'];

/** Parses a date cell (time part ignored). 2-digit years → 20xx. */
export function parseDate(v: string, f: DateFormat): ISODate | undefined {
  const s = v.trim().split(/[ T]/)[0] ?? '';
  const parts = s.split(/[./-]/).map((x) => x.trim());
  if (parts.length !== 3 || parts.some((p) => !/^\d+$/.test(p))) return undefined;
  const sep = s.match(/[./-]/)?.[0];
  const want = f.match(/[./-]/)?.[0];
  if (sep !== want) return undefined;
  let y: string, m: string, d: string;
  if (f.startsWith('YYYY')) [y, m, d] = parts as [string, string, string];
  else if (f.startsWith('MM')) [m, d, y] = parts as [string, string, string];
  else [d, m, y] = parts as [string, string, string];
  if (y.length === 2) y = `20${y}`;
  if (y.length !== 4) return undefined;
  const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  return isISODate(iso) ? iso : undefined;
}

/** The format that parses every non-empty value; DD/MM wins over MM/DD when both fit (European default). */
export function detectDateFormat(values: string[]): DateFormat | undefined {
  const vs = values.filter((v) => v.trim()).slice(0, 200);
  if (!vs.length) return undefined;
  return DATE_FORMATS.find((f) => vs.every((v) => parseDate(v, f) !== undefined));
}

/** Decimal separator of an amount column: ',' when values look like "12,50" / "1.234,56". */
export function detectDecimal(values: string[]): '.' | ',' {
  let comma = 0;
  let dot = 0;
  for (const raw of values.slice(0, 200)) {
    const v = raw.replace(/[^\d.,]/g, '');
    const m = v.match(/[.,](\d{1,2})$/);
    if (m) (v[v.length - m[1]!.length - 1] === ',' ? comma++ : dot++);
    else if (/\d\.\d{3},/.test(v)) comma++;
    else if (/\d,\d{3}\./.test(v)) dot++;
  }
  return comma > dot ? ',' : '.';
}

export interface Mapping {
  date: number;
  /** Signed amount column, or debit/credit pair. */
  amount?: number;
  debit?: number;
  credit?: number;
  payee?: number;
  note?: number;
  hasHeader: boolean;
  dateFormat: DateFormat;
  decimal: '.' | ',';
  /** Flip the sign (banks that export expenses as positive). */
  invert?: boolean;
}

const H = {
  date: /^(date|datum|dátum|booking date|transaction date|posting date|started date|completed date|dátum zaúčtovania|dátum transakcie|value date)$|date|datum|dátum/i,
  amount: /^(amount|suma|betrag|čiastka|castka|částka|value|amount \(eur\)|transaction amount)$|amount|suma|čiastka|betrag/i,
  debit: /debit|out|withdrawal|výdaj|money out|paid out/i,
  credit: /credit|in$|deposit|príjem|money in|paid in/i,
  payee: /payee|merchant|description|name|counterparty|protistrana|popis|príjemca|recipient|beneficiary|details|reference|účel/i,
  note: /note|memo|message|správa|poznámka|comment/i,
};

/** Best guess at the column mapping from headers and content. */
export function guessMapping(rows: string[][]): Mapping | undefined {
  if (!rows.length) return undefined;
  const first = rows[0]!;
  const width = Math.max(...rows.slice(0, 20).map((r) => r.length));
  const sample = rows.slice(1, 60);
  const col = (i: number, rs = sample) => rs.map((r) => r[i] ?? '');
  const isDateCol = (i: number, rs: string[][]) => detectDateFormat(col(i, rs)) !== undefined;
  const isNumCol = (i: number, rs: string[][]) => {
    const vs = col(i, rs).filter((v) => v);
    return vs.length > 0 && vs.every((v) => Money.parse(v) !== undefined);
  };
  const hasHeader = first.some((c, i) => c && !isDateCol(i, [first]) && Money.parse(c) === undefined);
  const data = hasHeader ? rows.slice(1, 60) : rows.slice(0, 60);
  const head = hasHeader ? first.map((h) => h.toLowerCase()) : [];
  const byHead = (re: RegExp, ok: (i: number) => boolean, skip: number[] = []) => head.findIndex((h, i) => re.test(h) && !skip.includes(i) && ok(i));

  const idx = [...Array(width).keys()];
  let date = byHead(H.date, (i) => isDateCol(i, data));
  if (date < 0) date = idx.find((i) => isDateCol(i, data)) ?? -1;
  if (date < 0) return undefined;
  const dateFormat = detectDateFormat(col(date, data))!;

  let amount = byHead(H.amount, (i) => isNumCol(i, data), [date]);
  let debit = -1;
  let credit = -1;
  if (amount < 0) {
    debit = byHead(H.debit, () => true, [date]);
    credit = byHead(H.credit, () => true, [date, debit]);
    if (debit < 0 || credit < 0) {
      debit = credit = -1;
      amount = idx.find((i) => i !== date && isNumCol(i, data)) ?? -1;
    }
  }
  if (amount < 0 && debit < 0) return undefined;
  const used = [date, amount, debit, credit];
  let payee = byHead(H.payee, () => true, used);
  if (payee < 0) payee = idx.find((i) => !used.includes(i) && col(i, data).some((v) => /[a-z]/i.test(v))) ?? -1;
  const note = byHead(H.note, () => true, [...used, payee]);
  const amountCols = amount >= 0 ? [amount] : [debit, credit];
  const decimal = detectDecimal(amountCols.flatMap((i) => col(i, data)));
  return {
    date,
    hasHeader,
    dateFormat,
    decimal,
    ...(amount >= 0 ? { amount } : { debit, credit }),
    ...(payee >= 0 ? { payee } : {}),
    ...(note >= 0 ? { note } : {}),
  };
}

export interface ImportRow {
  line: number;
  date: ISODate;
  amount: Cents;
  payee: string;
  note?: string;
  hash: string;
}

export interface BuildResult {
  rows: ImportRow[];
  errors: { line: number; reason: string }[];
}

export function buildRows(rows: string[][], m: Mapping): BuildResult {
  const out: ImportRow[] = [];
  const errors: BuildResult['errors'] = [];
  const data = m.hasHeader ? rows.slice(1) : rows;
  data.forEach((r, i) => {
    const line = i + (m.hasHeader ? 2 : 1);
    const date = parseDate(r[m.date] ?? '', m.dateFormat);
    if (!date) return errors.push({ line, reason: `Bad date "${r[m.date] ?? ''}"` });
    let amount: Cents | undefined;
    if (m.amount !== undefined) amount = Money.parseWith(r[m.amount] ?? '', m.decimal);
    else {
      const d = Money.parseWith(r[m.debit!] ?? '', m.decimal);
      const c = Money.parseWith(r[m.credit!] ?? '', m.decimal);
      if (d === undefined && c === undefined) amount = undefined;
      else amount = (c ?? 0) - Math.abs(d ?? 0);
    }
    if (amount === undefined) return errors.push({ line, reason: `Bad amount` });
    if (m.invert) amount = -amount;
    if (amount === 0) return;
    const payee = (m.payee !== undefined ? r[m.payee] : '')?.trim() ?? '';
    const note = m.note !== undefined ? r[m.note]?.trim() : undefined;
    out.push({ line, date, amount, payee, ...(note ? { note } : {}), hash: importHash(date, amount, payee) });
  });
  return { rows: out, errors };
}

export function importHash(date: ISODate, amount: Cents, payee: string | undefined): string {
  return `${date}|${amount}|${normPayee(payee)}`;
}

/**
 * Marks rows already in the ledger. Counts matter: two identical €3.20 coffees on one day in the file,
 * one already imported → only one is a duplicate.
 */
export function markDuplicates(rows: ImportRow[], existing: string[]): boolean[] {
  const have = new Map<string, number>();
  for (const h of existing) have.set(h, (have.get(h) ?? 0) + 1);
  return rows.map((r) => {
    const n = have.get(r.hash) ?? 0;
    if (n > 0) {
      have.set(r.hash, n - 1);
      return true;
    }
    return false;
  });
}

/** Category for a payee: the longest matching rule wins. */
export function applyRules(payee: string | undefined, rules: Rule[]): string | undefined {
  const p = normPayee(payee);
  if (!p) return undefined;
  let best: Rule | undefined;
  for (const r of rules) if (r.contains && p.includes(r.contains) && (!best || r.contains.length > best.contains.length)) best = r;
  return best?.categoryId;
}

/** A stable key for a CSV layout, used to remember the mapping. */
export function headerSignature(rows: string[][]): string {
  return (rows[0] ?? []).map((h) => h.toLowerCase().replace(/\s+/g, ' ')).join('|');
}
