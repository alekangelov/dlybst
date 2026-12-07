import { House } from 'lucide-react';
import { lazy } from 'react';
import type { ISODate } from '../../core/dates';
import { defineModule } from '../../core/module';
import { Hero, TodayCard } from '../../ui/card';
import { choresDaily, milestones } from './domain/history';
import { inLabel } from './domain/items';
import { type HomeModel, useHomeModel } from './model';
import { repo } from './store';
import './ui/home.css';

export type HomeM = HomeModel;

const Screens = lazy(() => import('./Screens'));
const Stats = lazy(() => import('./StatsSection'));
const AddForm = lazy(() => import('./AddForm'));

const setUp = (m: HomeM) => m.settings.onboarded;

export const home = defineModule<HomeM>({
  id: 'home',
  name: 'Home',
  icon: House,
  blurb: 'Chores and admin with a rhythm: filters, plants, renewals, expiry dates.',
  seed: () => repo.ensureSeeded(),
  useModel: useHomeModel,
  needsSetup: (m) => !setUp(m),

  Card({ m }) {
    if (!setUp(m)) return <TodayCard to="life/home" icon={House} name="Home" hero="Set up" sub="Pick the chores and renewals to keep track of" />;
    const c = m.card;
    return <TodayCard to="life/home" icon={House} name="Home" done={c.done} warn={c.warn} hero={c.label ? <Hero v={c.hero} label={c.label} /> : c.hero} sub={c.sub} />;
  },
  spark: 'chores',
  tile: (m) => {
    if (!setUp(m)) return { value: <Hero v="Set up" />, label: 'chores and admin' };
    if (m.counts.due) return { value: <Hero v={m.counts.due} unit="due" />, label: m.counts.overdue ? `${m.counts.overdue} overdue` : 'due today' };
    const next = m.rows[0];
    return { value: <Hero v="All done" />, label: next ? `next ${inLabel(next.status.days)}` : 'nothing scheduled' };
  },
  urgency: (m) => (!setUp(m) ? 5 : m.urgency),

  addTypes: [{ id: 'chore', label: 'Chore' }],
  AddForm,

  Screens,
  Stats,

  todo: (m) => {
    if (!setUp(m) || !m.rows.length) return [];
    const first = m.card.due[0];
    return [{ done: m.card.done, label: m.card.due.length === 1 && first ? `Do ${first.item.name}` : 'Home chores' }];
  },
  weekScore: (m) => (setUp(m) ? { score: m.week.score, label: m.week.label } : undefined),
  milestones: (m) =>
    milestones(m.items, m.log, m.today).map((x) => ({ id: `home.${x.id}`, module: 'home', title: x.title, detail: x.detail, unlocked: x.unlocked, progress: x.progress })),

  metrics: () => [{ id: 'chores', label: 'chores', fmt: (v) => `${Math.round(Math.abs(v) * 10) / 10}`, verb: ['did', 'more chores a day', 'fewer chores a day'] }],
  daily: (m, from: ISODate, to: ISODate) => choresDaily(m.log, from, to, m.today),

  demo: () => repo.loadDemo(),
  clear: () => repo.wipe(),
});
