import { useState, type ReactNode } from 'react';
import { addDays, fmtRelDay, type ISODate } from '../../../core/dates';
import { toast } from '../../../core/toast';
import { Chips, Field, Segmented } from '../../../ui/kit';
import { durationMin, nightOn, onTarget, validDuration } from '../domain/sleep';
import { clockOf, fmtClock, fmtDur, parseClock, resolveNight } from '../domain/time';
import type { Night } from '../domain/types';
import type { SleepM } from '../model';
import { repo } from '../store';

export interface NightDraft {
  id?: string;
  date: ISODate;
  bed: string;
  wake: string;
  quality?: number;
  nap: number;
}

/** Form values for a stored night, or the usual times for a new one. */
export function draftFor(m: SleepM, date: ISODate, n: Night | undefined = nightOn(m.nights, date)): NightDraft {
  const nap = m.napMin.get(date) ?? 0;
  if (n) return { id: n.id, date, bed: fmtClock(clockOf(n.bedAt)), wake: fmtClock(clockOf(n.wakeAt)), ...(n.quality !== undefined ? { quality: n.quality } : {}), nap };
  return { date, bed: fmtClock(m.s.usual.bed), wake: fmtClock(m.s.usual.wake), nap };
}

const NAPS = ['0', '20', '30', '45', '60', '90'] as const;

/**
 * Bed, wake, live duration, optional quality and nap. `pickDate` = "recent" shows Today / Yesterday,
 * "any" a date field (editing history).
 */
export function NightForm(props: { m: SleepM; initial: NightDraft; pickDate: 'recent' | 'any'; submit?: string; onSaved: () => void; extra?: ReactNode }) {
  const { m } = props;
  const [d, setD] = useState<NightDraft>(props.initial);
  const [busy, setBusy] = useState(false);
  const bed = parseClock(d.bed);
  const wake = parseClock(d.wake);
  const span = bed !== undefined && wake !== undefined && d.date ? resolveNight(d.date, bed, wake) : undefined;
  const dur = span ? durationMin(span) : undefined;
  const future = span !== undefined && span.wakeAt > Date.now() + 5 * 60_000;
  const ok = dur !== undefined && validDuration(dur) && !future;
  const short = span !== undefined && !onTarget(span, m.settings.targetMin);

  // Switching to a date that already has a night loads it, so saving edits rather than surprises.
  const pickDay = (date: ISODate) => setD(props.pickDate === 'recent' ? draftFor(m, date) : { ...d, date });

  async function save() {
    if (!span || !ok || busy) return;
    setBusy(true);
    try {
      const prevNap = m.napMin.get(d.date) ?? 0;
      const r = await repo.saveNight({ ...(d.id ? { id: d.id } : {}), date: d.date, ...span, ...(d.quality !== undefined ? { quality: d.quality } : {}) });
      if (d.nap !== prevNap) await repo.setNap(d.date, d.nap);
      toast(`${d.id ? 'Saved' : 'Logged'} ${fmtDur(durationMin(r.night))}`, {
        label: 'Undo',
        run: () =>
          void (async () => {
            await repo.undoSave(r);
            if (d.nap !== prevNap) await repo.setNap(d.date, prevNap);
            toast('Undone');
          })(),
      });
      props.onSaved();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack sl-form">
      {props.pickDate === 'recent' ? (
        <Segmented
          label="Night ending"
          value={d.date === m.today ? 'today' : 'yesterday'}
          onChange={(v) => pickDay(v === 'today' ? m.today : addDays(m.today, -1))}
          options={[
            { value: 'today', label: 'Woke today' },
            { value: 'yesterday', label: 'Woke yesterday' },
          ]}
        />
      ) : (
        <Field label="Woke up on">
          <input className="input sl-date" type="date" max={m.today} value={d.date} onChange={(e) => e.target.value && pickDay(e.target.value)} />
        </Field>
      )}

      <div className="grid2">
        <Field label="Bed">
          <input className="input sl-time" type="time" value={d.bed} onChange={(e) => setD({ ...d, bed: e.target.value })} />
        </Field>
        <Field label="Woke">
          <input className="input sl-time" type="time" value={d.wake} onChange={(e) => setD({ ...d, wake: e.target.value })} />
        </Field>
      </div>

      <div className="sl-dur" aria-live="polite">
        {future ? (
          <span className="warn-text small">That wake-up is still to come</span>
        ) : dur !== undefined && validDuration(dur) ? (
          <>
            <span className="sl-dur-v num">{fmtDur(dur)}</span>
            <span className={short ? 'warn-text small' : 'muted small'}>
              {short ? `${fmtDur(m.settings.targetMin - dur)} under target` : 'on target'} · {fmtRelDay(d.date, m.today).toLowerCase()}
            </span>
          </>
        ) : (
          <span className="muted small">Set bed and wake times</span>
        )}
      </div>

      <div className="field">
        <span>Quality</span>
        <div className="s-chips" role="group" aria-label="Quality">
          {[1, 2, 3, 4, 5].map((q) => (
            <button
              key={q}
              type="button"
              className="chip chip-btn sl-q num"
              aria-pressed={d.quality === q}
              onClick={() => {
                const { quality, ...rest } = d;
                setD(quality === q ? rest : { ...rest, quality: q });
              }}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <span>Nap that day</span>
        <Chips label="Nap minutes" value={String(d.nap) as (typeof NAPS)[number]} onChange={(v) => setD({ ...d, nap: Number(v) })} options={NAPS.map((v) => ({ value: v, label: v === '0' ? 'None' : `${v} min` }))} />
      </div>

      <button type="button" className="btn primary block" disabled={!ok || busy} onClick={() => void save()}>
        {props.submit ?? (d.id ? 'Update night' : 'Save night')}
      </button>
      {props.extra}
    </div>
  );
}
