import { Dumbbell } from 'lucide-react';
import { lazy, useMemo } from 'react';
import { useMinute } from '../../core/clock';
import { eachDay, type ISODate } from '../../core/dates';
import { defineModule } from '../../core/module';
import { Ring } from '../../ui/charts';
import { Hero, TodayCard } from '../../ui/card';
import { importData, parseBackup } from './db/backup';
import { estMinutes, isFinished } from './db/derive';
import { computeGamify, type Gamify } from './screens/gamify';
import { computeOverview, type Overview } from './screens/overview';
import { db, repo, useDays, useExercises, useRides, useSettings, useTemplates, useWorkouts } from './store';
import { toISODate } from './domain/week';
import './ui/train.css';

export interface TrainM {
  o: Overview;
  g: Gamify;
}

const Screens = lazy(() => import('./Screens'));
const Stats = lazy(() => import('./StatsSection'));
const AddForm = lazy(() => import('./AddForm'));

function useTrain(): TrainM | undefined {
  const s = useSettings();
  const t = useTemplates();
  const e = useExercises();
  const w = useWorkouts();
  const r = useRides();
  const d = useDays();
  const minute = useMinute();
  return useMemo(() => {
    if (!s || !t || !e || !w || !r || !d) return undefined;
    const o = computeOverview(s, t, e, w, r, d, new Date(minute * 60_000));
    return { o, g: computeGamify(o) };
  }, [s, t, e, w, r, d, minute]);
}

const dayOf = (ms: number) => toISODate(new Date(ms));
const liftedOn = (o: Overview, day: ISODate) => o.workouts.some((w) => isFinished(w) && dayOf(w.startedAt) === day);
const rodeOn = (o: Overview, day: ISODate) => o.rides.some((r) => r.date === day);
const restOn = (o: Overview, day: ISODate) => o.days.some((d) => d.date === day && d.rest);
const doneToday = (o: Overview) => liftedOn(o, o.today) || rodeOn(o, o.today) || restOn(o, o.today);
const setUp = (o: Overview) => o.settings.onboarded !== false;

const RIDE_NAME = { key: 'Key ride', z2: 'Z2 ride', easy: 'Easy ride' } as const;

export const train = defineModule<TrainM>({
  id: 'train',
  name: 'Train',
  icon: Dumbbell,
  blurb: 'Lifting queue with progression, rides, food and weight.',
  seed: () => repo.ensureSeeded(),
  useModel: useTrain,
  needsSetup: ({ o }) => !setUp(o),

  Card({ m: { o, g } }) {
    if (!setUp(o)) return <TodayCard to="life/train" icon={Dumbbell} name="Train" hero="Set up" sub="Units, phase and starting weights" />;
    const ring = (
      <Ring value={g.week.score / 100} size={52} stroke={6} label={`Week score ${g.week.score}`}>
        <span className="small num" style={{ fontWeight: 700 }}>{g.week.score}</span>
      </Ring>
    );
    if (o.active) {
      const done = o.active.items.reduce((n, i) => n + i.log.filter((l) => l.done).length, 0);
      const total = o.active.items.reduce((n, i) => n + i.log.length, 0);
      return <TodayCard to="life/train/train" icon={Dumbbell} name="Train" hero={o.active.name} sub={`In progress · ${done} of ${total} sets`} right={ring} />;
    }
    const lifted = liftedOn(o, o.today);
    const rode = rodeOn(o, o.today);
    if (lifted || rode || restOn(o, o.today)) {
      const what = [lifted && 'Lifted', rode && 'Rode'].filter(Boolean).join(' · ') || 'Rest day';
      return <TodayCard to="life/train" icon={Dumbbell} name="Train" done hero={what} sub={g.week.label} right={ring} />;
    }
    const ride = o.ride;
    const sub = `${RIDE_NAME[ride.kind]} ${ride.minutes} min suggested`;
    if (o.next) {
      return (
        <TodayCard
          to="life/train"
          icon={Dumbbell}
          name="Train"
          hero={<Hero v={o.next.name} label={`· ${estMinutes(o.next.items)} min`} />}
          sub={sub}
          right={ring}
        />
      );
    }
    return <TodayCard to="life/train" icon={Dumbbell} name="Train" hero={<Hero v={RIDE_NAME[ride.kind]} label={`· ${ride.minutes} min`} />} sub="Queue is empty" right={ring} />;
  },
  tile: ({ o, g }) => ({ value: setUp(o) ? <Hero v={g.week.score} unit="/ 100" /> : <Hero v="Set up" />, label: o.next ? `next: ${o.next.name}` : 'week score' }),
  urgency: ({ o }) => (!setUp(o) ? 5 : o.active ? 90 : doneToday(o) ? 0 : 30),

  addTypes: [
    { id: 'workout', label: 'Workout' },
    { id: 'ride', label: 'Ride' },
    { id: 'food', label: 'Food' },
  ],
  AddForm,

  Screens,
  Stats,

  todo: ({ o }) => (setUp(o) ? [{ done: doneToday(o), label: 'Train, ride or take the rest day' }] : []),
  weekScore: ({ o, g }) => (setUp(o) ? { score: g.week.score, label: g.week.label } : undefined),
  milestones: ({ g }) =>
    g.milestones.map((x) => ({ id: `train.${x.id}`, module: 'train', title: x.title, detail: x.description, unlocked: x.unlocked, progress: x.pct })),

  metrics: () => [
    { id: 'trained', label: 'training days', fmt: (v) => `${Math.round(Math.abs(v) * 100)}%`, verb: ['trained', 'more often', 'less often'], driver: true, split: () => ['on rest days', 'on training days'] },
    { id: 'kcal', label: 'calories', fmt: (v) => `${Math.round(Math.abs(v))} kcal`, verb: ['ate', 'more', 'less'] },
    { id: 'sets', label: 'sets', fmt: (v) => `${Math.round(Math.abs(v) * 10) / 10} sets`, verb: ['did', 'more sets', 'fewer sets'] },
  ],
  daily({ o }, from, to) {
    const out = new Map<ISODate, Record<string, number>>();
    const first = [o.workouts[0] && dayOf(o.workouts[0].startedAt), o.rides[0]?.date, o.days[0]?.date].filter((x): x is string => !!x).sort()[0];
    if (!first) return out;
    const sets = new Map<ISODate, number>();
    for (const w of o.workouts) {
      if (!isFinished(w)) continue;
      const d = dayOf(w.startedAt);
      sets.set(d, (sets.get(d) ?? 0) + w.items.reduce((n, i) => n + i.log.filter((l) => l.done).length, 0));
    }
    const kcal = new Map(o.days.filter((d) => d.kcal !== undefined).map((d) => [d.date, d.kcal!]));
    for (const d of eachDay(from < first ? first : from, to)) {
      const row: Record<string, number> = { trained: sets.has(d) || rodeOn(o, d) ? 1 : 0 };
      if (sets.has(d)) row.sets = sets.get(d)!;
      if (kcal.has(d)) row.kcal = kcal.get(d)!;
      out.set(d, row);
    }
    return out;
  },

  importLegacy: {
    label: 'Import wrk backup',
    check(text) {
      const file = parseBackup(text);
      return `${file.data.workouts.length} workouts from ${file.exportedAt.slice(0, 10)}`;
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
