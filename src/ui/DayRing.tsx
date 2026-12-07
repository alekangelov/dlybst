import type { ReactNode } from 'react';
import { reducedMotion } from './kit';

/**
 * The day ring: one arc per thing to do today, white when done, track when not, with a small gap between arcs.
 * It is the app's mark (see the icon), so it's the one element allowed to be big.
 */
export function DayRing(props: { parts: boolean[]; size?: number; stroke?: number; label: string; children?: ReactNode }) {
  const size = props.size ?? 108;
  const sw = props.stroke ?? 8;
  const r = (size - sw) / 2;
  const c = size / 2;
  const n = Math.max(1, props.parts.length);
  // Gap between arcs: room for both round caps plus a hair of air.
  const gap = n === 1 ? 0 : (sw * 1.6) / r;
  const span = (2 * Math.PI) / n - gap;
  const arc = (i: number) => {
    const a0 = -Math.PI / 2 + i * ((2 * Math.PI) / n) + gap / 2;
    const a1 = a0 + span;
    if (n === 1) return `M ${c} ${c - r} A ${r} ${r} 0 1 1 ${c - 0.01} ${c - r}`;
    const p = (a: number) => `${c + r * Math.cos(a)} ${c + r * Math.sin(a)}`;
    return `M ${p(a0)} A ${r} ${r} 0 ${span > Math.PI ? 1 : 0} 1 ${p(a1)}`;
  };
  const still = reducedMotion();
  return (
    <div className="dring" style={{ width: size, height: size }} role="img" aria-label={props.label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {props.parts.map((_, i) => (
          <path key={`t${i}`} d={arc(i)} fill="none" stroke="var(--surface3)" strokeWidth={sw} strokeLinecap="round" />
        ))}
        {props.parts.map((done, i) =>
          done ? (
            <path
              key={`d${i}`}
              className={still ? undefined : 'dring-on'}
              style={still ? undefined : { animationDelay: `${120 + i * 90}ms` }}
              d={arc(i)}
              pathLength={1}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={sw}
              strokeLinecap="round"
            />
          ) : null,
        )}
      </svg>
      {props.children && <div className="dring-c">{props.children}</div>}
    </div>
  );
}

/** A tiny ring for a day in a calendar: filled share of the day's dos (undefined = not tracked). */
export function DayDot(props: { value: number | undefined; today?: boolean; future?: boolean; title: string }) {
  const v = props.value;
  const size = 28;
  const sw = 3.5;
  const r = (size - sw) / 2;
  const C = 2 * Math.PI * r;
  return (
    <span className={`ddot${props.today ? ' today' : ''}${props.future ? ' future' : ''}${v !== undefined && v >= 1 ? ' full' : ''}`} title={props.title}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface3)" strokeWidth={sw} />
        {v !== undefined && v > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={sw}
            strokeLinecap="round"
            strokeDasharray={v >= 1 ? undefined : `${C * v} ${C}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </svg>
    </span>
  );
}
