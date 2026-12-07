import { useState } from 'react';
import type { AddProps } from '../../core/module';
import { BaseContext, hashQuery } from '../../core/router';
import { Card, Segmented } from '../../ui/kit';
import { estMinutes } from './db/derive';
import type { TrainM } from './index';
import { base, go } from './router';
import { AmountEntry, RideEntry, WeightEntry } from './screens/Log';
import { QuickAdd } from './screens/QuickAdd';
import { repo } from './store';
import './ui/meals.css';

type Food = 'kcal' | 'protein' | 'weight';

/** wrk's fast entries inside the shared Add sheet: start a workout, log a ride, log food or weight. */
export default function TrainAdd({ type, onDone, m: { o } }: AddProps & { m: TrainM }) {
  const [food, setFood] = useState<Food>('kcal');
  // iOS Shortcuts deep link (#/add/food?weight=81.2&kcal=650…): log it all and show what happened.
  const [shortcut] = useState(() => ['weight', 'kcal', 'protein', 'ride'].some((k) => hashQuery().has(k)));
  const day = o.days.find((d) => d.date === o.today) ?? { date: o.today };

  let body;
  if (shortcut) body = <QuickAdd embedded />;
  else if (type === 'ride') body = <RideEntry date={o.today} o={o} onDone={onDone} />;
  else if (type === 'food') {
    body = (
      <>
        <Segmented
          label="What"
          value={food}
          onChange={setFood}
          options={[
            { value: 'kcal', label: 'Calories' },
            { value: 'protein', label: 'Protein' },
            { value: 'weight', label: 'Weight' },
          ]}
        />
        {food === 'weight' && <WeightEntry key="w" day={day} o={o} onDone={onDone} />}
        {food === 'kcal' && <AmountEntry key="k" day={day} field="kcal" unit="kcal" chips={[100, 250, 500]} target={o.kcalToday} meals={o.settings.meals ?? []} onDone={onDone} />}
        {food === 'protein' && <AmountEntry key="p" day={day} field="proteinG" unit="g" chips={[20, 30, 40]} target={o.macros?.proteinG} meals={o.settings.meals ?? []} onDone={onDone} />}
      </>
    );
  } else {
    const next = o.next;
    body = (
      <>
        {o.active ? (
          <Card>
            <div className="eyebrow">In progress</div>
            <div className="hero-title">{o.active.name}</div>
            <button type="button" className="btn primary block" style={{ marginTop: 14 }} onClick={() => go('train')}>Resume</button>
          </Card>
        ) : next ? (
          <Card>
            <div className="eyebrow">Up next</div>
            <div className="hero-title">{next.name}</div>
            <div className="small muted num">{next.items.length} exercises · ~{estMinutes(next.items)}&nbsp;min</div>
            <button
              type="button"
              className="btn primary block"
              style={{ marginTop: 14 }}
              onClick={async () => {
                await repo.startWorkout(next.id);
                go('train');
              }}
            >
              Start {next.name}
            </button>
            <button type="button" className="btn ghost block small" style={{ marginTop: 4 }} onClick={() => go('train')}>Pick another session</button>
          </Card>
        ) : (
          <Card>
            <div className="h3">Queue is empty</div>
            <button type="button" className="btn secondary block" style={{ marginTop: 12 }} onClick={() => go('settings/queue')}>Set up queue</button>
          </Card>
        )}
        <button
          type="button"
          className="btn secondary block"
          onClick={async () => {
            await repo.upsertDay(o.today, { rest: !day.rest });
            onDone();
          }}
        >
          {day.rest ? 'Undo rest day' : 'Take a rest day'}
        </button>
      </>
    );
  }
  return <BaseContext.Provider value={base}><div className="stack add-train">{body}</div></BaseContext.Provider>;
}
