import { Moon } from 'lucide-react';
import { lazy } from 'react';
import { defineModule } from '../../core/module';
import { Hero, MiniBars, TodayCard } from '../../ui/card';
import { dailyMetrics, sleepSplit } from './domain/metrics';
import { DEBT_WARN } from './domain/summary';
import { fmtClock, fmtDur } from './domain/time';
import { type SleepM, useSleepModel } from './model';
import { repo } from './store';
import './ui/sleep.css';

export type { SleepM } from './model';

const Screens = lazy(() => import('./Screens'));
const Stats = lazy(() => import('./StatsSection'));
const AddForm = lazy(() => import('./AddForm'));

const setUp = (m: SleepM) => m.settings.onboarded;
const debtLine = (min: number) => (min > 0 ? `Sleep debt ${fmtDur(min)}` : 'No sleep debt');

/** Last 7 nights against the target, for the Today card. */
const week7 = (m: SleepM) => <MiniBars values={m.s.last14.slice(-7).map((n) => n.min)} target={m.settings.targetMin} label="Last 7 nights against your target" />;

export const sleep = defineModule<SleepM>({
  id: 'sleep',
  name: 'Sleep',
  icon: Moon,
  blurb: 'Bed and wake in two taps, sleep debt, tonight’s bedtime.',
  seed: () => repo.ensureSeeded(),
  useModel: useSleepModel,
  needsSetup: (m) => !setUp(m),

  Card({ m }) {
    if (!setUp(m)) return <TodayCard to="life/sleep" icon={Moon} name="Sleep" hero="Set up" sub="Your sleep target in one step" />;
    const { s } = m;
    if (s.lastMin === undefined) {
      return <TodayCard to="life/sleep" icon={Moon} name="Sleep" warn={s.debt >= DEBT_WARN} hero="Log last night" sub={`Usually ${fmtClock(s.usual.bed)} – ${fmtClock(s.usual.wake)}`} right={week7(m)} />;
    }
    return (
      <TodayCard
        to="life/sleep"
        icon={Moon}
        name="Sleep"
        done
        warn={s.debt >= DEBT_WARN}
        hero={<Hero v={fmtDur(s.lastMin)} label="last night" />}
        sub={`${debtLine(s.debt)} · bed by ${fmtClock(s.bedBy)}`}
        right={week7(m)}
      />
    );
  },
  spark: 'sleep',
  tile: (m) =>
    !setUp(m)
      ? { value: <Hero v="Set up" />, label: 'sleep' }
      : m.s.lastMin !== undefined
        ? { value: <Hero v={fmtDur(m.s.lastMin)} />, label: 'last night' }
        : { value: <Hero v={m.s.avg7 !== undefined ? fmtDur(m.s.avg7) : '–'} />, label: 'avg 7 nights' },
  urgency: (m) => {
    if (!setUp(m)) return 5;
    if (m.s.lastMin === undefined) return new Date().getHours() < 12 ? 45 : 25;
    return m.s.debt >= DEBT_WARN ? 30 : 0;
  },

  addTypes: [{ id: 'sleep', label: 'Sleep' }],
  AddForm,

  Screens,
  Stats,

  todo: (m) => (setUp(m) ? [{ done: m.s.lastMin !== undefined, label: 'Log last night’s sleep' }] : []),
  weekScore: (m) => (setUp(m) ? m.s.week : undefined),
  milestones: (m) => m.s.milestones.map((x) => ({ ...x, id: `sleep.${x.id}`, module: 'sleep' })),

  metrics: () => [
    { id: 'sleep', label: 'sleep', fmt: (v) => `${fmtDur(Math.abs(v) * 60)}`, verb: ['slept', 'more', 'less'], driver: true, split: sleepSplit },
    { id: 'quality', label: 'sleep quality', fmt: (v) => `${(Math.round(Math.abs(v) * 10) / 10).toFixed(1)} points`, verb: ['slept', 'better', 'worse'] },
  ],
  daily: (m, from, to) => dailyMetrics(m.nights, from, to),

  demo: () => repo.loadDemo(),
  clear: () => repo.wipe(),
});
