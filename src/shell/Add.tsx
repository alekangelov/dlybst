import { Suspense, useEffect, useRef } from 'react';
import { go } from '../core/router';
import { Header } from '../ui/kit';
import type { ShellProps } from './App';
import { updateApp } from './state';

/** One Add sheet: type chips first, then that module's fast-entry form. */
export function Add({ s, live, type }: ShellProps & { type: string | undefined }) {
  const types = live.flatMap((l) => (l.def.AddForm ? (l.def.addTypes ?? []).map((t) => ({ ...t, l })) : []));
  const picked = types.find((t) => t.id === type) ?? types.find((t) => t.id === s.lastAdd) ?? types[0];

  const chips = useRef<HTMLDivElement>(null);
  // Keep the picked type visible in the scrolling chip row.
  useEffect(() => {
    const el = chips.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    const row = chips.current;
    if (el && row) row.scrollLeft = Math.max(0, el.offsetLeft - row.clientWidth / 2 + el.offsetWidth / 2);
  }, [picked?.id]);

  useEffect(() => {
    if (picked && picked.id !== s.lastAdd) void updateApp({ lastAdd: picked.id });
  }, [picked, s.lastAdd]);

  if (!picked) {
    return (
      <div className="screen">
        <Header title="Add" />
        <div className="card empty">Turn on a module in Settings to log things here.</div>
      </div>
    );
  }
  const Form = picked.l.def.AddForm!;
  return (
    <div className="screen add-screen">
      <Header title="Add" />
      <div ref={chips} className="hscroll add-types" role="tablist" aria-label="What to add">
        {types.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            className="chip chip-btn"
            aria-selected={t.id === picked.id}
            aria-pressed={t.id === picked.id}
            onClick={() => location.replace(`#/add/${t.id}`)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <Suspense fallback={null}>
        <Form key={picked.id} type={picked.id} m={picked.l.m} onDone={() => go('')} />
      </Suspense>
    </div>
  );
}
