import { FileUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { buildRows, DATE_FORMATS, type DateFormat, guessMapping, headerSignature, type Mapping, markDuplicates, parseCSV } from '../domain/csv';
import { fmtDay } from '../domain/dates';
import { guessCategory } from '../domain/entry';
import { Money } from '../domain/money';
import { go } from '../router';
import { repo } from '../store';
import { Amount, Card, Empty, Header, Toggle } from '../ui/kit';
import { toast } from '../ui/toast';
import type { Model } from './model';
import { Picker } from './TxEdit';

type Stage = 'pick' | 'map' | 'review';

export function CsvImport({ m }: { m: Model }) {
  const [stage, setStage] = useState<Stage>('pick');
  const [rows, setRows] = useState<string[][]>([]);
  const [map, setMap] = useState<Mapping | undefined>();
  const [acc, setAcc] = useState(m.settings.defaultAccountId ?? m.activeAccounts[0]?.id ?? '');
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [cats, setCats] = useState<Record<number, string>>({});
  const [skip, setSkip] = useState<Record<number, boolean>>({});
  const [remember, setRemember] = useState(true);
  const [existing, setExisting] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const load = async (raw: string) => {
    setErr('');
    const r = parseCSV(raw);
    if (r.length < 2) return setErr('That doesn’t look like a CSV with transactions.');
    const saved = m.settings.csvMappings[headerSignature(r)];
    const g = saved ?? guessMapping(r);
    if (!g) return setErr('Couldn’t find a date and an amount column. Check the file.');
    if (saved?.accountId && m.accIndex.get(saved.accountId)) setAcc(saved.accountId);
    setRows(r);
    setMap(g);
    setExisting(await repo.existingHashes());
    setStage('map');
  };

  const built = useMemo(() => (map ? buildRows(rows, map) : { rows: [], errors: [] }), [rows, map]);
  const dups = useMemo(() => markDuplicates(built.rows, existing), [built.rows, existing]);
  // Category guesses: rules first, then the payee's history.
  const guesses = useMemo(
    () =>
      built.rows.map((r) => guessCategory(r.payee, m.transactions, m.rules)),
    [built.rows, m.rules, m.transactions],
  );

  const cols = map ? Math.max(...rows.slice(0, 20).map((r) => r.length)) : 0;
  const head = map?.hasHeader ? rows[0]! : Array.from({ length: cols }, (_, i) => `Column ${i + 1}`);
  const colOpts = (none: boolean) => [...(none ? [{ value: '-1', label: 'None' }] : []), ...head.map((h, i) => ({ value: String(i), label: h || `Column ${i + 1}` }))];
  const setCol = (k: 'date' | 'amount' | 'debit' | 'credit' | 'payee' | 'note', v: string) => {
    if (!map) return;
    const n = Number(v);
    const next = { ...map } as Mapping;
    if (n < 0) delete (next as Partial<Mapping>)[k];
    else (next as unknown as Record<string, number>)[k] = n;
    setMap(next);
  };

  const doImport = async () => {
    if (!map) return;
    setBusy(true);
    const pick = built.rows
      .map((r, i) => ({ ...r, i }))
      .filter((r) => !(skip[r.i] ?? dups[r.i]))
      .map((r) => {
        const c = cats[r.i] ?? guesses[r.i];
        return { ...r, ...(c ? { categoryId: c } : {}) };
      });
    const n = await repo.importRows(pick, acc);
    if (remember) for (const [i, c] of Object.entries(cats)) if (c) await repo.rememberRule(built.rows[Number(i)]!.payee, c);
    await repo.updateSettings({ csvMappings: { ...m.settings.csvMappings, [headerSignature(rows)]: { ...map, accountId: acc } } });
    toast(`Imported ${n} transactions`);
    go('history');
  };

  if (stage === 'pick') {
    return (
      <div className="screen">
        <Header backTo="settings" backLabel="Settings" eyebrow="Bank export" title="Import CSV" />
        <Card>
          <div className="stack">
            <div className="small muted">Export transactions from your bank as CSV. bdgt finds the date, amount and payee columns, spots duplicates and remembers the layout for next time.</div>
            <label className="btn primary block" style={{ position: 'relative' }}>
              <FileUp size={18} /> Choose file
              <input type="file" accept=".csv,text/csv,text/plain" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0 }} onChange={async (e) => { const f = e.target.files?.[0]; if (f) await load(await f.text()); }} />
            </label>
            <textarea className="input text" style={{ height: 120, padding: 12, fontSize: 14 }} placeholder="…or paste CSV text" value={text} onChange={(e) => setText(e.target.value)} aria-label="CSV text" />
            {text.trim() && <button type="button" className="btn secondary block" onClick={() => load(text)}>Use pasted text</button>}
            {err && <div className="small warn-text">{err}</div>}
          </div>
        </Card>
      </div>
    );
  }

  if (!map) return null;
  if (stage === 'map') {
    const preview = built.rows.slice(0, 6);
    return (
      <div className="screen">
        <Header eyebrow={`${rows.length - (map.hasHeader ? 1 : 0)} rows`} title="Columns" />
        <section className="s-group">
          <div className="card flush">
            <Picker label="Into account" value={acc} onChange={setAcc} options={m.activeAccounts.map((a) => ({ value: a.id, label: a.name }))} />
            <Picker label="Date" value={String(map.date)} onChange={(v) => setCol('date', v)} options={colOpts(false)} />
            <Picker label="Date format" value={map.dateFormat} onChange={(v) => setMap({ ...map, dateFormat: v as DateFormat })} options={DATE_FORMATS.map((f) => ({ value: f, label: f }))} />
            {map.amount !== undefined ? (
              <Picker label="Amount" value={String(map.amount)} onChange={(v) => setCol('amount', v)} options={colOpts(false)} />
            ) : (
              <>
                <Picker label="Money out" value={String(map.debit ?? -1)} onChange={(v) => setCol('debit', v)} options={colOpts(true)} />
                <Picker label="Money in" value={String(map.credit ?? -1)} onChange={(v) => setCol('credit', v)} options={colOpts(true)} />
              </>
            )}
            <Picker label="Decimal mark" value={map.decimal} onChange={(v) => setMap({ ...map, decimal: v as '.' | ',' })} options={[{ value: '.', label: '12.50' }, { value: ',', label: '12,50' }]} />
            <Picker label="Payee" value={String(map.payee ?? -1)} onChange={(v) => setCol('payee', v)} options={colOpts(true)} />
            <Picker label="Note" value={String(map.note ?? -1)} onChange={(v) => setCol('note', v)} options={colOpts(true)} />
            <div className="list-row s-row"><span className="grow">First row is a header</span><Toggle checked={map.hasHeader} label="Header row" onChange={(v) => setMap({ ...map, hasHeader: v })} /></div>
            <div className="list-row s-row"><span className="grow">Flip signs<div className="s-sub">If spending shows as positive</div></span><Toggle checked={!!map.invert} label="Flip signs" onChange={(v) => setMap({ ...map, invert: v })} /></div>
          </div>
        </section>
        <Card flush>
          {preview.length ? preview.map((r) => (
            <div key={r.line} className="kv"><span>{fmtDay(r.date)} · {r.payee || '—'}</span><b className="num"><Amount c={r.amount} currency={m.currency} sign={r.amount > 0} /></b></div>
          )) : <Empty title="Nothing parses yet" text="Pick the right columns and formats." />}
        </Card>
        {built.errors.length > 0 && <div className="small warn-text">{built.errors.length} rows skipped (e.g. line {built.errors[0]!.line}: {built.errors[0]!.reason}).</div>}
        <button type="button" className="btn primary block" disabled={!built.rows.length || !acc} onClick={() => setStage('review')}>Review {built.rows.length}</button>
        <button type="button" className="btn ghost block" onClick={() => setStage('pick')}>Different file</button>
      </div>
    );
  }

  const count = built.rows.filter((_, i) => !(skip[i] ?? dups[i])).length;
  const dupCount = dups.filter(Boolean).length;
  const catOpts = m.activeCats;
  return (
    <div className="screen">
      <Header eyebrow={`${dupCount} already in bdgt`} title="Review" />
      <Card flush>
        {built.rows.slice(0, 400).map((r, i) => {
          const off = skip[i] ?? dups[i];
          return (
            <div key={r.line} className={`imp-row${off ? ' dup' : ''}`}>
              <input type="checkbox" aria-label={`Import ${r.payee}`} checked={!off} onChange={(e) => setSkip({ ...skip, [i]: !e.target.checked })} style={{ width: 22, height: 22, accentColor: '#f2f2f2' }} />
              <span className="grow" style={{ minWidth: 0 }}>
                <div className="tx-name" style={{ fontSize: 15 }}>{r.payee || '—'}</div>
                <div className="tx-sub">{fmtDay(r.date)}{dups[i] ? ' · duplicate' : ''}</div>
              </span>
              <select className="select" style={{ height: 36, fontSize: 14, width: 120 }} aria-label="Category" value={cats[i] ?? guesses[i] ?? ''} onChange={(e) => setCats({ ...cats, [i]: e.target.value })}>
                <option value="">—</option>
                {catOpts.filter((c) => (r.amount > 0 ? true : c.group !== 'income')).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <b className="num" style={{ fontSize: 14, minWidth: 70, textAlign: 'right' }}>{Money.format(r.amount, m.currency)}</b>
            </div>
          );
        })}
      </Card>
      {built.rows.length > 400 && <div className="small muted">Showing the first 400; all {built.rows.length} are imported.</div>}
      <div className="card flush">
        <div className="list-row s-row"><span className="grow">Remember categories<div className="s-sub">Creates “payee contains” rules</div></span><Toggle checked={remember} label="Remember categories" onChange={setRemember} /></div>
      </div>
      <button type="button" className="btn primary block" disabled={!count || busy} onClick={doImport}>Import {count}</button>
      <button type="button" className="btn ghost block" onClick={() => setStage('map')}>Back to columns</button>
    </div>
  );
}
