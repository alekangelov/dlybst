/**
 * Life tile glance: the last N days of one daily metric, today on the right in white.
 * 0/1 metrics draw as a dot row; others as bars scaled to the window's max. Missing days stay as faint stubs.
 */
export function Spark(props: { values: (number | undefined)[]; binary?: boolean; label: string }) {
  const v = props.values;
  const n = v.length;
  if (!n) return null;
  if (props.binary) {
    return (
      <span className="spark-dots" role="img" aria-label={props.label} style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {v.map((x, i) => (
          <i key={i} className={`${x ? 'on' : ''}${i === n - 1 ? ' now' : ''}`} style={x ? { animationDelay: `${120 + i * 25}ms` } : undefined} />
        ))}
      </span>
    );
  }
  const W = 100;
  const H = 28;
  const gap = 2.2;
  const bw = (W - gap * (n - 1)) / n;
  const max = Math.max(...v.map((x) => x ?? 0), 0) || 1;
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={props.label}>
      {v.map((x, i) => {
        const h = x && x > 0 ? Math.max(2.5, (x / max) * H) : 1.5;
        return (
          <rect
            key={i}
            className={x && x > 0 ? 'grow-up' : undefined}
            style={x && x > 0 ? { animationDelay: `${100 + i * 25}ms` } : undefined}
            x={i * (bw + gap)}
            y={H - h}
            width={bw}
            height={h}
            rx={Math.min(1.5, bw / 2)}
            fill={i === n - 1 && x ? 'var(--accent)' : x && x > 0 ? '#5b5d63' : 'var(--surface3)'}
          />
        );
      })}
    </svg>
  );
}
