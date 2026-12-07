import { addDays, type ISODate } from './dates';
import type { ModuleId, Todo } from './module';

/** Share of the day's dos done (0..1). No dos = nothing to do = undefined. */
export function ringValue(todos: Todo[]): number | undefined {
  if (!todos.length) return undefined;
  return todos.filter((t) => t.done).length / todos.length;
}

/**
 * Today's card order: pinned modules first (in pinned order), then the rest by urgency (desc),
 * ties keep the enabled order.
 */
export function orderCards(enabled: ModuleId[], pinned: ModuleId[], urgency: (id: ModuleId) => number): ModuleId[] {
  const on = new Set(enabled);
  const pins = pinned.filter((id) => on.has(id));
  const rest = enabled.filter((id) => !pins.includes(id));
  const idx = new Map(enabled.map((id, i) => [id, i]));
  rest.sort((a, b) => urgency(b) - urgency(a) || (idx.get(a) ?? 0) - (idx.get(b) ?? 0));
  return [...pins, ...rest];
}

/** Combined week score: plain average of the modules that report one. */
export function combinedScore(scores: (number | undefined)[]): number | undefined {
  const xs = scores.filter((s): s is number => s !== undefined && Number.isFinite(s));
  if (!xs.length) return undefined;
  return Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
}

export function scoreWord(score: number): string {
  return score >= 85 ? 'Strong week' : score >= 70 ? 'Good week' : score >= 50 ? 'Steady' : score >= 30 ? 'Building' : 'Fresh start';
}

/** Consecutive days (ending yesterday, plus today if full) with a full ring. */
export function ringStreak(history: Record<string, number>, today: ISODate): number {
  let n = (history[today] ?? 0) >= 1 ? 1 : 0;
  let d = addDays(today, -1);
  while ((history[d] ?? 0) >= 1) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** Days with a full ring, all time. */
export const fullDays = (history: Record<string, number>) => Object.values(history).filter((v) => v >= 1).length;
