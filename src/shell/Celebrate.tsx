import { Award } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import type { AppSettings } from '../core/db';
import { Sheet } from '../ui/kit';
import type { Live } from './state';
import { updateApp } from './state';

/** Shows freshly unlocked milestones (any module) once. First run marks everything already unlocked silently. */
export function Celebrate({ s, live }: { s: AppSettings; live: Live[] }) {
  const all = useMemo(() => live.flatMap((l) => l.def.milestones?.(l.m) ?? []), [live]);
  const seen = useMemo(() => new Set((s.celebrated ?? []).map((c) => c.id)), [s.celebrated]);
  const fresh = s.celebrated ? all.filter((x) => x.unlocked && !seen.has(x.id)) : [];
  const freshKey = fresh.map((x) => x.id).join();
  const mark = (ids: string[]) => {
    const now = Date.now();
    void updateApp({ celebrated: [...(s.celebrated ?? []), ...ids.filter((id) => !seen.has(id)).map((id) => ({ id, at: now }))] });
  };
  useEffect(() => {
    if (!s.celebrated) mark(all.filter((x) => x.unlocked).map((x) => x.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.celebrated === undefined]);
  const first = fresh[0];
  const done = () => mark(fresh.map((x) => x.id));
  return (
    <Sheet open={!!first} onClose={done} title="Milestone">
      {first && (
        <div className="stack celebrate" key={freshKey}>
          <span className="t-ic"><Award /></span>
          <div className="onb-title" style={{ fontSize: 28 }}>{first.title}</div>
          <div className="muted">{first.detail}</div>
          {fresh.length > 1 && <div className="small muted">+{fresh.length - 1} more in Trophies</div>}
          <button type="button" className="btn primary block" onClick={done}>Nice</button>
        </div>
      )}
    </Sheet>
  );
}
