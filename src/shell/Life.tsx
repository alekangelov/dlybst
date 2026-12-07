import { Suspense, useMemo } from 'react';
import { useToday } from '../core/clock';
import { addDays, type ISODate } from '../core/dates';
import type { AnyModule, ModuleId } from '../core/module';
import { href } from '../core/router';
import { Card, Header } from '../ui/kit';
import { Spark } from '../ui/Spark';
import { moduleById } from '../modules';
import type { ShellProps } from './App';
import { updateApp } from './state';

const SPARK_DAYS = 14;

/** The tile's spark metric over the last 14 days, oldest first. */
function sparkOf(def: AnyModule, m: unknown, today: ISODate): { values: (number | undefined)[]; binary: boolean; label: string } | undefined {
  if (!def.spark || !def.daily) return undefined;
  const from = addDays(today, -(SPARK_DAYS - 1));
  const daily = def.daily(m, from, today);
  const values = Array.from({ length: SPARK_DAYS }, (_, i) => daily.get(addDays(from, i))?.[def.spark!]);
  const seen = values.filter((x) => x !== undefined);
  if (!seen.some((x) => x! > 0)) return undefined;
  const binary = seen.every((x) => x === 0 || x === 1);
  const metric = def.metrics?.(m).find((x) => x.id === def.spark);
  return { values, binary, label: `${def.name}: ${metric?.label ?? def.spark}, last ${SPARK_DAYS} days` };
}

/** Grid of module tiles: hero number, caption and a 14-day spark. */
export function Life({ live }: ShellProps) {
  const today = useToday();
  const sparks = useMemo(() => new Map(live.map(({ def, m }) => [def.id, sparkOf(def, m, today)])), [live, today]);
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
              {sparks.get(def.id) && <Spark {...sparks.get(def.id)!} />}
            </a>
          );
        })}
      </div>
      <a className="life-more small muted" href={href('settings')}>Choose modules</a>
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
