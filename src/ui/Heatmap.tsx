import { addDays, DOW_SHORT, fmtDay, type ISODate, weekStart } from '../core/dates';

export interface HeatCell {
  date: ISODate;
  /** 0 = empty … 4 = strongest. */
  level: 0 | 1 | 2 | 3 | 4;
  /** Outlined (e.g. a no-spend check-in). */
  mark?: boolean;
  title?: string;
}

/** `weeks` full weeks ending with the current one, Monday first: [week][day]. */
export function heatWeeks(today: ISODate, weeks: number): ISODate[][] {
  const first = addDays(weekStart(today), -(weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, i) => addDays(first, w * 7 + i)));
}

/**
 * Calendar heatmap: columns are weeks, rows Monday → Sunday. Monochrome intensity;
 * `hotTop` paints level 4 amber (money: way over budget). Used by money (spend) and journal (mood).
 */
export function Heatmap(props: { cells: HeatCell[][]; today: ISODate; label: string; legend: [string, string]; hotTop?: boolean }) {
  const swatches = ['var(--surface2)', '#3d3f45', '#6b6e75', '#b4b6bb', props.hotTop ? 'var(--warn)' : 'var(--accent)'];
  return (
    <>
      <div className="heat-legend" aria-hidden="true">
        <span>{props.legend[0]}</span>
        {swatches.map((c) => <i key={c} style={{ background: c }} />)}
        <span>{props.legend[1]}</span>
      </div>
      <div className="heat-wrap">
        <div className="heat-dow" aria-hidden="true">
          {DOW_SHORT.map((d, i) => <span key={d}>{i % 2 === 0 ? d.slice(0, 1) : ''}</span>)}
        </div>
        <div className={`heat${props.hotTop ? '' : ' mono'}`} role="img" aria-label={props.label}>
          {props.cells.flat().map((d) => (
            <i
              key={d.date}
              className={`l${d.level}${d.date > props.today ? ' future' : ''}${d.mark && d.level === 0 ? ' ns' : ''}${d.date === props.today ? ' today' : ''}`}
              title={d.title ?? fmtDay(d.date)}
            />
          ))}
        </div>
      </div>
    </>
  );
}
