import { Check, ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { href } from '../core/router';

/** A Today card: module eyebrow, one hero, one quiet line. The whole card links into the module. */
export function TodayCard(props: { to: string; icon: LucideIcon; name: string; hero: ReactNode; sub?: ReactNode; done?: boolean; warn?: boolean; right?: ReactNode }) {
  const Icon = props.icon;
  return (
    <a className={`card mcard${props.warn ? ' warn' : ''}`} href={href(props.to)}>
      <div className="mcard-top">
        <Icon aria-hidden="true" />
        <span className="eyebrow grow">{props.name}</span>
        {props.done && (
          <span className="mcard-done" aria-label="Done for today">
            <Check aria-hidden="true" />
          </span>
        )}
        <ChevronRight className="chev" aria-hidden="true" />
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
