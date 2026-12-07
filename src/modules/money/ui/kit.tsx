import { useEffect, useState } from 'react';
import { useCountUp } from '../../../ui/kit';
import { Money, type Cents } from '../domain/money';
import { CatIcon } from './icons';

export * from '../../../ui/kit';

/** Amount with the currency symbol small and muted beside it. */
export function Amount(props: { c: Cents; currency: string; sign?: boolean; whole?: boolean | 'always' | 'auto'; className?: string; count?: boolean }) {
  const v = useCountUp(props.c, props.count ? 700 : 0);
  const c = props.count ? Math.round(v) : props.c;
  const full = Money.format(c, props.currency, { bare: true, sign: props.sign, whole: props.whole });
  // Sign goes before the symbol: −€3.20, +€12.
  const sign = /^[−+]/.test(full) ? full[0] : '';
  const body = sign ? full.slice(1) : full;
  const sym = Money.symbol(props.currency);
  const after = Money.symbolAfter(props.currency);
  return (
    <span className={`amt num${props.className ? ` ${props.className}` : ''}`}>
      {sign}
      {!after && <span className="amt-sym">{sym}</span>}
      {body}
      {after && <span className="amt-sym">{'\u00a0'}{sym}</span>}
    </span>
  );
}

/** Money text field: keeps its own text while focused and commits cents on blur/enter. */
export function MoneyInput(props: { value: Cents | undefined; onCommit: (v: Cents | undefined) => void; label: string; placeholder?: string; className?: string; allowNegative?: boolean }) {
  const show = (v: Cents | undefined) => (v === undefined ? '' : Money.toInput(v));
  const [text, setText] = useState(show(props.value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(show(props.value));
  }, [props.value, focused]);
  const commit = () => {
    const v = text.trim() === '' ? undefined : Money.parse(text);
    if (text.trim() !== '' && v === undefined) return setText(show(props.value));
    const out = v !== undefined && !props.allowNegative ? Math.abs(v) : v;
    if (out !== props.value) props.onCommit(out);
  };
  return (
    <input
      className={props.className ?? 'input center'}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      enterKeyHint="done"
      aria-label={props.label}
      placeholder={props.placeholder}
      value={text}
      onFocus={(e) => {
        setFocused(true);
        e.currentTarget.select();
      }}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        setFocused(false);
        commit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );
}

export function CatBadge(props: { icon: string | undefined; size?: 'sm' | 'md' }) {
  return (
    <span className={`cat-ic${props.size === 'sm' ? ' sm' : ''}`} aria-hidden="true">
      <CatIcon name={props.icon} />
    </span>
  );
}

