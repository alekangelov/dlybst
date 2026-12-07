import { Award } from 'lucide-react';
import { repo } from '../store';
import { Sheet } from '../ui/kit';
import { type Gamify, useNewUnlocks } from './gamify';
import type { Model } from './model';

/** Shows freshly unlocked milestones once. */
export function Celebrate({ m, g }: { m: Model; g: Gamify }) {
  const fresh = useNewUnlocks(m, g);
  const first = fresh[0];
  const done = () => void repo.celebrate(fresh.map((x) => x.id));
  return (
    <Sheet open={!!first} onClose={done} title="Milestone">
      {first && (
        <div className="stack celebrate">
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
