import { Check, ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { href } from '../core/router';

/** A Today card: module eyebrow, one hero, one quiet line. The whole card links into the module. */
export function TodayCard(props: { to: string; icon: LucideIcon; name: string; hero: ReactNode; sub?: ReactNode; done?: boolean; warn?: boolean; right?: ReactNode }) {
  const Icon = props.icon;
  return (
    <a className={`card mcard${props.warn ? ' warn' : ''}${props.done ? ' is-done' : ''}`} href={href(props.to)}>
      <div className="mcard-top">
        <Icon aria-hidden="true" />
        <span className="eyebrow grow">{props.name}</span>
        {props.done ? (
          <span className="mcard-done" aria-label="Done for today">
            <Check aria-hidden="true" />
          </span>
        ) : (
          <ChevronRight className="chev" aria-hidden="true" />
        )}
      </div>
      <div className="mcard-body">
        <div className="grow">
          <div className="mcard-hero">{props.hero}</div>
          {props.sub && <div className="mcard-sub">{props.sub}</div>}
        </div>
        {props.right}
      </div>
    </a>
  );
}

/** Hero value with a small muted unit beside it ("1h 10m", "23 days"). */
export function Hero(props: { v: ReactNode; unit?: ReactNode; label?: ReactNode }) {
  return (
    <span className="hero-v num">
      {props.v}
      {props.unit !== undefined && <span className="hero-u">{' '}{props.unit}</span>}
      {props.label !== undefined && <span className="hero-l">{' '}{props.label}</span>}
    </span>
  );
}

/** Card-side glance: up to 7 small bars (e.g. last nights) with an optional dashed target. Undefined = no data. */
export function MiniBars(props: { values: (number | undefined)[]; target?: number; label: string }) {
  const W = 58;
  const H = 40;
  const n = props.values.length;
  const max = Math.max(props.target ?? 0, ...props.values.map((v) => v ?? 0), 1) * 1.08;
  const bw = 6;
  const gap = n > 1 ? (W - bw * n) / (n - 1) : 0;
  const ty = props.target !== undefined ? H - (props.target / max) * H : undefined;
  return (
    <svg className="mini-bars" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={props.label}>
      {props.values.map((v, i) => {
        const h = v === undefined ? 3 : Math.max(3, (v / max) * H);
        const last = i === n - 1;
        return (
          <rect
            key={i}
            className="grow-up"
            style={{ animationDelay: `${i * 30}ms` }}
            x={i * (bw + gap)}
            y={H - h}
            width={bw}
            height={h}
            rx={3}
            fill={v === undefined ? 'var(--surface2)' : last ? 'var(--accent)' : 'var(--surface3)'}
          />
        );
      })}
      {ty !== undefined && <line x1={0} x2={W} y1={ty} y2={ty} stroke="var(--muted)" strokeDasharray="2 3" strokeWidth={1} />}
    </svg>
  );
}

/** Card-side glance: this week Monday → Sunday as dots; filled = done that day. */
export function WeekDots(props: { days: boolean[]; today: number; label: string }) {
  return (
    <span className="week-dots" role="img" aria-label={props.label}>
      {props.days.map((on, i) => (
        <i key={i} className={`${on ? 'on' : ''}${i === props.today ? ' now' : ''}${i > props.today ? ' later' : ''}`} style={{ animationDelay: `${i * 40}ms` }} />
      ))}
    </span>
  );
}
