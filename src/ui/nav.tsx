import { ChevronLeft } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { href } from '../core/router';

/** Top of a module's main screens: one row with a round back button to Life and the section pills. */
export function ModuleNav(props: { id: string; items: { path: string; label: string }[]; active: string }) {
  const row = useRef<HTMLDivElement>(null);
  // Keep the current section's pill in view when the row scrolls (Settings sits off-screen on narrow phones).
  useEffect(() => {
    const r = row.current;
    const el = r?.querySelector<HTMLElement>('[aria-current="page"]');
    if (r && el && (el.offsetLeft + el.offsetWidth > r.clientWidth + r.scrollLeft || el.offsetLeft < r.scrollLeft)) r.scrollLeft = el.offsetLeft - 16;
  }, [props.active]);
  return (
    <nav className="mnav" aria-label="Sections">
      <a className="icon-btn mnav-back" href={href('life')} aria-label="Back to Life">
        <ChevronLeft />
      </a>
      <div ref={row} className="hscroll mnav-pills">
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
