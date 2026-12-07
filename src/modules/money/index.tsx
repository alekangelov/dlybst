import { Wallet } from 'lucide-react';
import { lazy, useEffect, useMemo } from 'react';
import { eachDay, type ISODate } from '../../core/dates';
import { defineModule } from '../../core/module';
import { Ring } from '../../ui/charts';
import { Hero, TodayCard } from '../../ui/card';
import { importData, parseBackup } from './db/backup';
import { isLogged } from './domain/habits';
import { Money } from './domain/money';
import { computeGamify, type Gamify } from './screens/gamify';
import { buildModel, type Model, useData, useToday } from './screens/model';
import { potCurrencies, potSlice } from './domain/pots';
import { db, repo } from './store';
import { Amount } from './ui/kit';
import './ui/money.css';

export interface MoneyM {
  /** Main-currency pot: Today card, day ring, week score, trophies, insights. */
  m: Model;
  g: Gamify;
  /** Every currency pot, main first. One entry when everything is in the main currency. */
  pots: { currency: string; m: Model }[];
  /** The pot picked in the module (Overview, Budget, Stats, History). */
  view: Model;
  /** All accounts in every currency (Settings, Add, editing a transaction). */
  full: Model;
}

const Screens = lazy(() => import('./Screens'));
const Stats = lazy(() => import('./StatsSection'));
const AddExpense = lazy(() => import('./AddForm'));

function useMoney(): MoneyM | undefined {
  const d = useData();
  const today = useToday();
  const built = useMemo(() => {
    if (!d) return undefined;
    const main = d.settings.currency;
    const currencies = potCurrencies(d.accounts, main);
    const full = buildModel(d, today);
    // One currency (the usual case): the full model is the main pot.
    const pots = currencies.length === 1 ? [{ currency: main, m: full }] : currencies.map((c) => ({ currency: c, m: buildModel(potSlice(d, c), today) }));
    const view = pots.find((p) => p.currency === d.settings.pot)?.m ?? pots[0]!.m;
    return { m: pots[0]!.m, pots, view, full };
  }, [d, today]);
  const m = built?.m;
  const g = useMemo(() => (m ? computeGamify(m) : undefined), [m]);
  // A new day while the app stays open: post what came due.
  const loaded = !!d;
  useEffect(() => {
    if (loaded) void repo.runAutoPost(today).catch(() => 0);
  }, [loaded, today]);
  return built && g ? { ...built, g } : undefined;
}

const setUp = ({ m }: MoneyM) => m.settings.onboarded;

export const money = defineModule<MoneyM>({
  id: 'money',
  name: 'Money',
  icon: Wallet,
  blurb: 'Safe to spend today, budgets, bills, goals.',
  seed: () => repo.ensureSeeded(),
  useModel: useMoney,
  needsSetup: (x) => !setUp(x),

  Card({ m: { m, pots } }) {
    const s = m.safe;
    if (!m.settings.onboarded) return <TodayCard to="life/money" icon={Wallet} name="Money" hero="Set up" sub="Payday, accounts and budget in two minutes" />;
    const logged = isLogged(m.facts, m.today);
    return (
      <TodayCard
        to="life/money"
        icon={Wallet}
        name="Money"
        done={logged}
        warn={s.today < 0}
        right={
          <Ring value={Math.min(1, s.used)} size={46} stroke={5} label={`${Math.round(s.used * 100)}% of the flexible budget used`}>
            <span className="ring-mini num">{Math.round(s.used * 100)}%</span>
          </Ring>
        }
        hero={
          <>
            <Amount c={s.today} currency={m.currency} whole="auto" count /> <span className="hero-l">safe</span>
          </>
        }
        sub={
          `${s.spentToday > 0
            ? `Spent ${Money.format(s.spentToday, m.currency, { whole: 'auto' })} today`
            : m.facts.noSpend.has(m.today)
              ? 'No-spend day'
              : 'Nothing spent yet today'}${pots.slice(1).map((p) => ` · ${Money.format(p.m.safe.today, p.currency, { whole: 'auto' })} safe`).join('')}`
        }
      />
    );
  },
  spark: 'spend',
  tile: ({ m }) => ({ value: m.settings.onboarded ? <Amount c={m.safe.today} currency={m.currency} whole="auto" /> : <Hero v="Set up" />, label: 'safe today' }),
  urgency: ({ m }) => (!m.settings.onboarded ? 5 : m.safe.today < 0 ? 60 : isLogged(m.facts, m.today) ? 0 : new Date().getHours() >= 18 ? 40 : 20),

  addTypes: [{ id: 'expense', label: 'Expense' }],
  AddForm: AddExpense,

  Screens,
  Stats,

  todo: ({ m }) => (m.settings.onboarded ? [{ done: isLogged(m.facts, m.today), label: 'Log spending or a no-spend day' }] : []),
  weekScore: ({ m, g }) => (m.settings.onboarded ? { score: g.week.score, label: g.week.label } : undefined),
  milestones: ({ g }) => g.milestones.map((x) => ({ id: `money.${x.id}`, module: 'money', title: x.title, detail: x.detail, unlocked: x.unlocked, progress: x.progress })),

  metrics: ({ m }) => [
    {
      id: 'spend',
      label: 'spend',
      fmt: (v) => Money.format(Math.round(Math.abs(v)), m.currency, { whole: 'auto' }),
      verb: ['spent', 'more', 'less'],
    },
    { id: 'noSpend', label: 'no-spend days', fmt: (v) => `${Math.round(Math.abs(v) * 100)}%`, verb: ['had no-spend days', 'more often', 'less often'] },
  ],
  daily({ m }, from: ISODate, to: ISODate) {
    const out = new Map<ISODate, Record<string, number>>();
    const start = from < m.facts.since ? m.facts.since : from;
    if (!m.settings.onboarded || start > to) return out;
    for (const d of eachDay(start, to)) {
      // Only days the user was tracking count (logged something or declared no-spend).
      if (!isLogged(m.facts, d)) continue;
      const spend = m.facts.spend.get(d) ?? 0;
      out.set(d, { spend, noSpend: m.facts.noSpend.has(d) && spend <= 0 ? 1 : 0 });
    }
    return out;
  },

  importLegacy: {
    label: 'Import bdgt backup',
    check(text) {
      const file = parseBackup(text);
      return `${file.data.transactions.length} transactions from ${file.exportedAt.slice(0, 10)}`;
    },
    async run(text) {
      const file = parseBackup(text);
      await importData(db, file);
      return Object.values(file.data).reduce((n, rows) => n + rows.length, 0);
    },
  },
  demo: () => repo.loadDemo(),
  clear: () => repo.wipe(),
});
