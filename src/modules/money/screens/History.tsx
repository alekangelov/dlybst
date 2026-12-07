import { Search, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import { normPayee } from '../domain/ledger';
import { Money } from '../domain/money';
import { href } from '../router';
import { Card, Chips, Empty, Header } from '../ui/kit';
import type { Model } from './model';
import { TxList } from './parts';

export function History({ m }: { m: Model }) {
  const [q, setQ] = useState('');
  const [acc, setAcc] = useState<string>('all');
  const [limit, setLimit] = useState(120);
  const list = useMemo(() => {
    const nq = normPayee(q);
    const amt = Money.parse(q);
    return [...m.transactions]
      .filter((t) => acc === 'all' || t.accountId === acc)
      .filter((t) => acc !== 'all' || !(t.transferId && t.amount > 0))
      .filter((t) => {
        if (!q.trim()) return true;
        const cat = t.categoryId ? m.catIndex.get(t.categoryId)?.name : '';
        return normPayee(`${t.payee ?? ''} ${cat ?? ''} ${t.note ?? ''}`).includes(nq) || (amt !== undefined && Math.abs(t.amount) === Math.abs(amt));
      })
      .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
  }, [m.transactions, m.catIndex, q, acc]);

  return (
    <div className="screen">
      <Header backTo="" backLabel="Today" title="History" right={<a className="icon-btn" href={href('import')} aria-label="Import CSV"><Upload /></a>} />
      <div className="search">
        <Search />
        <input className="input" type="search" placeholder="Payee, category, note or amount" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {m.activeAccounts.length > 1 && (
        <Chips label="Account" value={acc} onChange={setAcc} options={[{ value: 'all', label: 'All' }, ...m.activeAccounts.map((a) => ({ value: a.id, label: a.name }))]} />
      )}
      <Card flush>
        {list.length ? <TxList m={m} txs={list.slice(0, limit)} /> : <Empty title={q ? 'No matches' : 'No transactions yet'} />}
      </Card>
      {list.length > limit && (
        <button type="button" className="btn secondary block" onClick={() => setLimit(limit + 200)}>
          Show more ({list.length - limit})
        </button>
      )}
    </div>
  );
}
