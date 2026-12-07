import type { Unit } from '../domain/units';

export * from '../../../ui/kit';

export const wt = (v: number, unit: Unit = 'kg') => `${Number(v.toFixed(2))} ${unit}`;

/** Compact kg/lb switch. */
export function UnitToggle(props: { unit: Unit; onChange: (u: Unit) => void; label: string }) {
  return (
    <div className="unit-toggle" role="group" aria-label={props.label}>
      <span className="seg-thumb" aria-hidden="true" style={{ width: 'calc((100% - 4px) / 2)', transform: `translateX(${props.unit === 'lb' ? 100 : 0}%)` }} />
      {(['kg', 'lb'] as const).map((u) => (
        <button key={u} type="button" aria-pressed={props.unit === u} onClick={() => props.unit !== u && props.onChange(u)}>
          {u}
        </button>
      ))}
    </div>
  );
}
