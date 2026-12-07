/**
 * A person's initials in a circle, ringed by how far they are through their cadence
 * (`progress` 0..1+). Overdue (≥ 1) closes the ring; `warn` turns it amber, always paired with text nearby.
 */
export function Avatar(props: { name: string; progress?: number; warn?: boolean; size?: number }) {
  const size = props.size ?? 44;
  const sw = 2.5;
  const r = (size - sw) / 2;
  const C = 2 * Math.PI * r;
  const p = props.progress === undefined ? undefined : Math.max(0, Math.min(1, props.progress));
  return (
    <span className={`avatar${props.warn ? ' warn' : ''}`} style={{ width: size, height: size }} aria-hidden="true">
      {p !== undefined && (
        <svg viewBox={`0 0 ${size} ${size}`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface3)" strokeWidth={sw} />
          {p > 0 && (
            <circle
              className="avatar-arc"
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={props.warn ? 'var(--warn)' : 'var(--accent)'}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeDasharray={`${C * p} ${C}`}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          )}
        </svg>
      )}
      <span className="avatar-i">{initials(props.name)}</span>
    </span>
  );
}

export function initials(name: string): string {
  const w = name.trim().split(/\s+/).filter(Boolean);
  if (!w.length) return '?';
  const a = [...w[0]!][0] ?? '';
  const b = w.length > 1 ? ([...w[w.length - 1]!][0] ?? '') : ([...w[0]!][1] ?? '');
  return (a + (w.length > 1 ? b : '')).toUpperCase();
}
