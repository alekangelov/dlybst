import { ChevronLeft } from 'lucide-react';
import { href } from '../core/router';

/** Top of a module's main screens: back to Life + section pills. */
export function ModuleNav(props: { id: string; items: { path: string; label: string }[]; active: string }) {
  return (
    <nav className="mnav" aria-label="Sections">
      <a className="back" href={href('life')}>
        <ChevronLeft size={20} />
        Life
      </a>
      <div className="hscroll mnav-pills">
        {props.items.map((it) => (
          <a
            key={it.path}
            className="chip chip-btn"
            href={href(`life/${props.id}${it.path ? `/${it.path}` : ''}`)}
            aria-pressed={props.active === it.path}
            aria-current={props.active === it.path ? 'page' : undefined}
          >
            {it.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
