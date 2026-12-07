import type { Account, Category, Transaction } from '../domain/types';

const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** Spreadsheet-friendly export: one row per transaction, amounts as decimals. */
export function transactionsCsv(txs: Transaction[], accs: Account[], cats: Category[]): string {
  const an = new Map(accs.map((a) => [a.id, a.name]));
  const cn = new Map(cats.map((c) => [c.id, c.name]));
  const rows = [['date', 'amount', 'account', 'category', 'payee', 'note', 'transfer']];
  for (const t of [...txs].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    rows.push([t.date, (t.amount / 100).toFixed(2), an.get(t.accountId) ?? '', t.categoryId ? (cn.get(t.categoryId) ?? '') : '', t.payee ?? '', t.note ?? '', t.transferId ? 'yes' : '']);
  }
  return rows.map((r) => r.map(q).join(',')).join('\n');
}
