import { stripQuery } from '../../../core/router';
import { Hourglass } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Money, type Cents } from '../domain/money';
import { isReady, readyIn, wishStats } from '../domain/wishlist';
import { repo } from '../store';
import { Amount, Card, Empty, Field, Header, MoneyInput, Stat } from '../ui/kit';
import { toast } from '../ui/toast';
import type { Model } from './model';

export function Wishlist({ m }: { m: Model }) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState<Cents | undefined>();
  const [cat, setCat] = useState('shopping');
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 60_000);
    // Prefill from "Can I afford it?" → #/wishlist?amount=…
    const h = window.location.hash;
    const i = h.indexOf('?');
    if (i >= 0) {
      const p = new URLSearchParams(h.slice(i + 1));
      const a = Money.parse(p.get('amount') ?? '');
      if (a) setAmount(Math.abs(a));
      if (p.get('name')) setName(p.get('name')!);
      stripQuery();
    }
    return () => clearInterval(iv);
  }, []);
  const stats = wishStats(m.wishes);
  const waiting = m.wishes.filter((w) => w.status === 'waiting').sort((a, b) => a.until - b.until);
  const decided = m.wishes.filter((w) => w.status !== 'waiting').sort((a, b) => (b.decidedAt ?? 0) - (a.decidedAt ?? 0)).slice(0, 20);
  const wantCats = m.activeCats.filter((c) => c.group === 'wants' || c.group === 'needs');
  const acc = m.settings.defaultAccountId ?? m.activeAccounts[0]?.id;

  return (
    <div className="screen">
      <Header backTo="" backLabel="Today" eyebrow={`${m.settings.coolOffHours}h cool-off`} title="Wishlist" />
      <Card>
        <div className="grid3">
          <Stat v={<Amount c={stats.savedByWaiting} currency={m.currency} whole="always" />} k="Not spent" />
          <Stat v={stats.skipped} k="Skipped" />
          <Stat v={stats.bought} k="Bought" />
        </div>
      </Card>

      <Card>
        <div className="stack">
          <div className="small muted">Want something? Park it here. Decide after the cool-off, when the urge has passed.</div>
          <Field label="What">
            <input className="input text" value={name} placeholder="Noise-cancelling headphones" onChange={(e) => setName(e.target.value)} aria-label="What" />
          </Field>
          <div className="grid2">
            <Field label="Price">
              <MoneyInput value={amount} onCommit={setAmount} label="Price" placeholder="0" />
            </Field>
            <Field label="Category">
              <select className="select" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
                {wantCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          </div>
          <button
            type="button"
            className="btn primary block"
            disabled={!name.trim() || !amount}
            onClick={async () => {
              await repo.addWish(name.trim(), amount!, cat);
              toast(`Parked for ${m.settings.coolOffHours}h`);
              setName('');
              setAmount(undefined);
            }}
          >
            <Hourglass size={18} /> Sleep on it
          </button>
        </div>
      </Card>

      <section className="s-group">
        <div className="eyebrow s-cap">Waiting</div>
        <div className="card flush">
          {waiting.length ? waiting.map((w) => {
            const ready = isReady(w, now);
            return (
              <div key={w.id} className="wish">
                <div className="grow">
                  <div className="tx-name">{w.name}</div>
                  <div className={`tx-sub${ready ? '' : ''}`}>{readyIn(w, now)}</div>
                </div>
                <div className="stack" style={{ gap: 6, alignItems: 'flex-end' }}>
                  <b className="num"><Amount c={w.amount} currency={m.currency} /></b>
                  <div className="wish-actions">
                    <button type="button" className="btn secondary sm" onClick={() => repo.decideWish(w.id, 'skipped').then(() => toast(`${Money.format(w.amount, m.currency)} not spent`))}>Skip</button>
                    <button type="button" className="btn ghost sm" disabled={!ready} onClick={() => repo.decideWish(w.id, 'bought', acc).then(() => toast('Logged as spent'))}>Buy</button>
                  </div>
                </div>
              </div>
            );
          }) : <Empty title="Nothing waiting" text="The best purchase is sometimes the one you sleep on." />}
        </div>
        <div className="s-foot">Skip any time. Buy unlocks after the cool-off and logs the expense.</div>
      </section>

      {decided.length > 0 && (
        <section className="s-group">
          <div className="eyebrow s-cap">Decided</div>
          <div className="card flush">
            {decided.map((w) => (
              <div key={w.id} className="wish">
                <div className="grow">
                  <div className="tx-name">{w.name}</div>
                  <div className="tx-sub">{w.status === 'skipped' ? 'Skipped' : 'Bought'}</div>
                </div>
                <span className={`num ${w.status === 'skipped' ? '' : 'muted'}`}><Amount c={w.amount} currency={m.currency} /></span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
