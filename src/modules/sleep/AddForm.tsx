import { Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useMinute } from '../../core/clock';
import type { AddProps } from '../../core/module';
import { BaseContext, hashQuery, stripQuery } from '../../core/router';
import { toast } from '../../core/toast';
import { durationMin, validDuration } from './domain/sleep';
import { fmtClock, fmtDur, nightEndingAt, parseClock } from './domain/time';
import type { SleepM } from './model';
import { base } from './router';
import { draftFor, NightForm, type NightDraft } from './screens/NightForm';
import { repo } from './store';
import './ui/sleep.css';

/** Deep link: #/add/sleep?bed=23:10&wake=07:00&q=4 prefills the form. */
function fromQuery(d: NightDraft): NightDraft {
  const q = hashQuery();
  const bed = q.get('bed');
  const wake = q.get('wake');
  const quality = Number(q.get('q') ?? q.get('quality'));
  return {
    ...d,
    ...(parseClock(bed) !== undefined ? { bed: fmtClock(parseClock(bed)!) } : {}),
    ...(parseClock(wake) !== undefined ? { wake: fmtClock(parseClock(wake)!) } : {}),
    ...(Number.isInteger(quality) && quality >= 1 && quality <= 5 ? { quality } : {}),
  };
}

/** Sleep in the shared Add sheet: one big "Woke up" for the morning, or bed + wake times. */
export default function SleepAdd({ onDone, m }: AddProps & { m: SleepM }) {
  const [initial] = useState(() => fromQuery(draftFor(m, m.today)));
  useEffect(() => stripQuery(), []);
  const minute = useMinute();
  const now = nightEndingAt(minute * 60_000, m.s.usual.bed);
  const nowMin = durationMin(now);
  const logged = m.s.last !== undefined;

  async function wokeUp() {
    const r = nightEndingAt(Date.now(), m.s.usual.bed);
    if (!validDuration(durationMin(r))) return toast('Set the times below');
    try {
      const saved = await repo.saveNight(r);
      toast(`Logged ${fmtDur(durationMin(r))}`, { label: 'Undo', run: () => void repo.undoSave(saved).then(() => toast('Undone')) });
      onDone();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save');
    }
  }

  return (
    <BaseContext.Provider value={base}>
      <div className="stack sl-add">
        {!logged && validDuration(nowMin) && (
          <button type="button" className="sl-woke" onClick={() => void wokeUp()}>
            <Sun aria-hidden="true" />
            <span className="grow">
              <span className="sl-woke-t">Woke up</span>
              <span className="sl-woke-s num">
                {fmtClock(m.s.usual.bed)} → now · {fmtDur(nowMin)}
              </span>
            </span>
          </button>
        )}
        <NightForm m={m} initial={initial} pickDate="recent" onSaved={onDone} />
      </div>
    </BaseContext.Provider>
  );
}
