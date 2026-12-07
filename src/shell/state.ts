import { useLiveQuery } from 'dexie-react-hooks';
import { appDb } from '../core/appDb';
import { addDays, toISO, weekdayMon, type ISODate } from '../core/dates';
import { type AppSettings, defaultAppSettings } from '../core/db';
import type { AnyModule, ModuleId } from '../core/module';
import { MODULES } from '../modules';

export const useAppSettings = () => useLiveQuery(() => appDb.settings.get('app'));

export async function ensureApp(): Promise<void> {
  if (!(await appDb.settings.get('app'))) await appDb.settings.put(defaultAppSettings(MODULES.map((m) => m.id)));
  for (const m of MODULES) await m.seed?.().catch(() => undefined);
}

export const updateApp = (patch: Partial<Omit<AppSettings, 'id'>>) => appDb.settings.update('app', patch);

/** Every module's live model. Calls each module's hook in a fixed order. */
export function useModels(): Partial<Record<ModuleId, unknown>> {
  const out: Partial<Record<ModuleId, unknown>> = {};
  for (const m of MODULES) out[m.id] = m.useModel();
  return out;
}

/** An enabled module with its (loaded) model. */
export interface Live {
  def: AnyModule;
  m: unknown;
}

export function liveModules(s: AppSettings, models: Partial<Record<ModuleId, unknown>>): Live[] {
  const on = new Set(s.enabled);
  return MODULES.filter((d) => on.has(d.id) && models[d.id] !== undefined).map((def) => ({ def, m: models[def.id] }));
}

/** All enabled modules have their model loaded. */
export const allLoaded = (s: AppSettings, models: Partial<Record<ModuleId, unknown>>) => s.enabled.every((id) => !MODULES.some((d) => d.id === id) || models[id] !== undefined);

/** Sample data in every enabled module. */
export async function loadDemo(enabled: ModuleId[]): Promise<void> {
  for (const m of MODULES) if (enabled.includes(m.id)) await m.demo?.();
  const app = await appDb.settings.get('app');
  if (app) await updateApp({ ringHistory: { ...demoRingHistory(toISO(new Date()), enabled.length || 1), ...app.ringHistory } });
}

/** Ten weeks of believable day-ring history before today: mostly good days, softer weekends, the odd miss. */
export function demoRingHistory(today: ISODate, parts: number): Record<ISODate, number> {
  const out: Record<ISODate, number> = {};
  for (let i = 70; i >= 1; i--) {
    const d = addDays(today, -i);
    const h = ((i * 2654435761) >>> 0) % 1000 / 1000;
    const weekend = weekdayMon(d) >= 5;
    const done = Math.min(parts, Math.max(1, Math.round(parts * (weekend ? 0.45 + h * 0.5 : 0.6 + h * 0.5))));
    out[d] = done / parts;
  }
  return out;
}
