import { Suspense } from 'react';
import type { ModuleId } from '../core/module';
import { href } from '../core/router';
import { Card, Header } from '../ui/kit';
import { moduleById } from '../modules';
import type { ShellProps } from './App';
import { updateApp } from './state';

/** Grid of module tiles: hero number + icon. */
export function Life({ live }: ShellProps) {
  return (
    <div className="screen">
      <Header eyebrow="Everything else" title="Life" />
      <div className="grid2">
        {live.map(({ def, m }) => {
          const t = def.tile(m);
          const Icon = def.icon;
          return (
            <a key={def.id} className="card tile" href={href(`life/${def.id}`)}>
              <div className="between">
                <span className="eyebrow">{def.name}</span>
                <span className="tile-icon" aria-hidden="true"><Icon /></span>
              </div>
              <div className="tile-value num">{t.value}</div>
              <div className="small muted tile-label">{t.label}</div>
            </a>
          );
        })}
      </div>
      <a className="btn ghost block small" href={href('settings')}>Choose modules</a>
    </div>
  );
}

/** #/life/<id>/… → that module's own screens. */
export function ModuleRoute({ live, s, id, path }: ShellProps & { id: string; path: string[] }) {
  const l = live.find((x) => x.def.id === id);
  if (!l) {
    const def = moduleById(id);
    return (
      <div className="screen">
        <Header title={def?.name ?? 'Not found'} backTo="life" backLabel="Life" />
        {def ? (
          <Card>
            <div className="h3">{def.name} is off</div>
            <div className="small muted">{def.blurb}</div>
            <button type="button" className="btn primary" style={{ marginTop: 14 }} onClick={() => void updateApp({ enabled: [...s.enabled, def.id as ModuleId] })}>
              Turn on
            </button>
          </Card>
        ) : (
          <div className="card empty">Nothing here.</div>
        )}
      </div>
    );
  }
  const S = l.def.Screens;
  return (
    <Suspense fallback={<div className="screen" />}>
      <S path={path} m={l.m} />
    </Suspense>
  );
}
