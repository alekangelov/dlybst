import { Users } from 'lucide-react';
import { lazy } from 'react';
import { defineModule } from '../../core/module';
import { Hero, TodayCard } from '../../ui/card';
import { dailyMetrics, urgency } from './domain/derive';
import { type PeopleModel, usePeopleModel } from './model';
import { repo } from './store';
import './ui/people.css';

export type { PeopleModel };

const Screens = lazy(() => import('./Screens'));
const Stats = lazy(() => import('./StatsSection'));
const AddForm = lazy(() => import('./AddForm'));

const fmtPct = (v: number) => `${Math.round(Math.abs(v) * 100)}%`;
const fmt1 = (v: number) => String(Math.round(Math.abs(v) * 10) / 10);

export const people = defineModule<PeopleModel>({
  id: 'people',
  name: 'People',
  icon: Users,
  blurb: 'Keep in touch: who’s overdue, birthdays, gift ideas.',
  seed: () => repo.ensureSeeded(),
  useModel: usePeopleModel,
  needsSetup: (m) => !m.settings.onboarded,

  Card({ m }) {
    if (!m.settings.onboarded) return <TodayCard to="life/people" icon={Users} name="People" hero="Set up" sub="Add the people you want to keep up with" />;
    const h = m.headline;
    return (
      <TodayCard
        to="life/people"
        icon={Users}
        name="People"
        done={m.active.length > 0 && m.nobodyOverdue}
        warn={m.warn}
        hero={h.hero}
        sub={h.sub}
      />
    );
  },
  spark: 'social',
  tile: (m) => {
    if (!m.settings.onboarded || !m.active.length) return { value: <Hero v="Add" />, label: 'people to keep up with' };
    if (m.queue.length) return { value: <Hero v={m.queue.length} label="overdue" />, label: `reach out to ${m.queue[0]!.person.name}` };
    return { value: <Hero v={m.streak.current} unit={m.streak.current === 1 ? 'day' : 'days'} />, label: 'nobody overdue' };
  },
  urgency,

  addTypes: [{ id: 'contact', label: 'Contact' }],
  AddForm,

  Screens,
  Stats,

  todo: (m) => (m.settings.onboarded && m.active.length ? [{ done: m.nobodyOverdue, label: m.queue[0] ? `Reach out to ${m.queue[0].person.name}` : 'Stay in touch' }] : []),
  weekScore: (m) => (m.settings.onboarded && m.week ? { score: m.week.score, label: m.week.label } : undefined),
  milestones: (m) => m.milestones.map((x) => ({ id: `people.${x.id}`, module: 'people', title: x.title, detail: x.detail, unlocked: x.unlocked, progress: x.progress })),

  metrics: () => [
    {
      id: 'social',
      label: 'days with contact',
      fmt: fmtPct,
      verb: ['were in touch', 'more often', 'less often'],
      driver: true,
      split: () => ['on days without contact', 'on days with contact'],
    },
    { id: 'contacts', label: 'contacts', fmt: (v) => `${fmt1(Math.abs(v))}`, verb: ['reached out', 'more times a day', 'fewer times a day'] },
  ],
  daily: (m, from, to) => dailyMetrics(m.log, from, to),

  demo: () => repo.loadDemo(),
  clear: () => repo.wipe(),
});
