import { addDays, weekdayMon, weekStart } from '../../core/dates';
import { NotebookPen } from 'lucide-react';
import { lazy } from 'react';
import { defineModule } from '../../core/module';
import { Hero, TodayCard, WeekDots } from '../../ui/card';
import { dailyMetrics } from './domain/stats';
import { type JournalM, useJournalModel } from './model';
import { repo } from './store';
import './ui/journal.css';

export type { JournalM } from './model';

const Screens = lazy(() => import('./Screens'));
const Stats = lazy(() => import('./StatsSection'));
const AddForm = lazy(() => import('./AddForm'));

export const journal = defineModule<JournalM>({
  id: 'journal',
  name: 'Journal',
  icon: NotebookPen,
  blurb: 'One line a day and a mood. Streaks and “on this day”.',
  seed: () => repo.ensureSeeded(),
  useModel: useJournalModel,
  // Nothing to set up: the first line is the onboarding.
  needsSetup: () => false,

  Card({ m }) {
    const c = m.card;
    const mon = weekStart(m.today);
    const days = Array.from({ length: 7 }, (_, i) => m.byDate.has(addDays(mon, i)));
    return (
      <TodayCard
        to="life/journal"
        icon={NotebookPen}
        name="Journal"
        done={c.written}
        hero={<span className="jr-hero">{c.hero}</span>}
        sub={c.sub}
        right={<WeekDots days={days} today={weekdayMon(m.today)} label={`Written ${days.filter(Boolean).length} of 7 days this week`} />}
      />
    );
  },
  spark: 'mood',
  tile: (m) => ({ value: <Hero v={m.streak} unit={m.streak === 1 ? 'day' : 'days'} />, label: m.wroteToday ? 'streak' : 'streak · write today' }),
  urgency: (m) => (m.wroteToday ? 0 : new Date().getHours() >= 20 ? 35 : 10),

  addTypes: [{ id: 'journal', label: 'Journal' }],
  AddForm,

  Screens,
  Stats,

  todo: (m) => [{ done: m.wroteToday, label: 'Write one line' }],
  weekScore: (m) => (m.week ? { score: m.week.score, label: m.week.label } : undefined),
  milestones: (m) => m.milestones.map((x) => ({ id: `journal.${x.id}`, module: 'journal', title: x.title, detail: x.detail, unlocked: x.unlocked, progress: x.progress })),

  metrics: () => [
    { id: 'mood', label: 'mood', fmt: (v) => `${(Math.round(Math.abs(v) * 10) / 10).toFixed(1)} points`, verb: ['felt', 'better', 'worse'] },
    { id: 'wrote', label: 'journaling', fmt: (v) => `${Math.round(Math.abs(v) * 100)}%`, verb: ['wrote', 'more often', 'less often'] },
  ],
  daily: (m, from, to) => dailyMetrics(m.entries, from, to, m.today),

  demo: () => repo.loadDemo(),
  clear: () => repo.wipe(),
});
