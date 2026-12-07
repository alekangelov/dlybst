import type { ISODate } from '../core/dates';
import type { MetricDef, ModuleId } from '../core/module';

/** One module's daily numbers over the window. */
export interface Source {
  module: ModuleId;
  metrics: MetricDef[];
  daily: Map<ISODate, Record<string, number>>;
}

export interface Insight {
  key: string;
  driver: { module: ModuleId; metric: string };
  outcome: { module: ModuleId; metric: string };
  /** "After nights under 6.5 h you spent €18 more" */
  text: string;
  /** Paired days. */
  n: number;
  /** Outcome mean in the low (first) and high bucket. */
  low: number;
  high: number;
  /** Standardised effect (Cohen's d, signed low − high). */
  d: number;
  /** Ranking strength. */
  strength: number;
}

export const MIN_DAYS = 21;
const MIN_BUCKET = 7;
/** |d| at least this, and the difference at least MIN_REL of the outcome's mean. */
const MIN_D = 0.35;
const MIN_REL = 0.1;

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
function variance(xs: number[]) {
  const m = mean(xs);
  return xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length - 1);
}
export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const i = Math.floor(s.length / 2);
  return s.length % 2 ? s[i]! : (s[i - 1]! + s[i]!) / 2;
}
const isBinary = (xs: number[]) => xs.every((x) => x === 0 || x === 1);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Bucketed comparison for one driver/outcome pair: split days by the driver (0 vs 1, or below vs at-or-above
 * the median), compare the outcome's mean. Undefined unless there are ≥ 21 paired days, ≥ 7 per bucket and a
 * meaningful difference. Never causal: it only says what happened on which days.
 */
export function compare(driver: { src: Source; m: MetricDef }, outcome: { src: Source; m: MetricDef }): Insight | undefined {
  const pairs: [number, number][] = [];
  for (const [day, row] of driver.src.daily) {
    const x = row[driver.m.id];
    const y = outcome.src.daily.get(day)?.[outcome.m.id];
    if (x === undefined || y === undefined || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    pairs.push([x, y]);
  }
  if (pairs.length < MIN_DAYS) return undefined;
  const xs = pairs.map((p) => p[0]);
  const binary = isBinary(xs);
  const med = binary ? 0.5 : median(xs);
  const lowY = pairs.filter(([x]) => (binary ? x === 0 : x < med)).map((p) => p[1]);
  const highY = pairs.filter(([x]) => (binary ? x === 1 : x >= med)).map((p) => p[1]);
  if (lowY.length < MIN_BUCKET || highY.length < MIN_BUCKET) return undefined;
  const low = mean(lowY);
  const high = mean(highY);
  const diff = low - high;
  const sd = Math.sqrt((variance(lowY) * (lowY.length - 1) + variance(highY) * (highY.length - 1)) / (pairs.length - 2));
  const d = sd > 0 ? diff / sd : diff === 0 ? 0 : Math.sign(diff) * 10;
  const base = Math.abs(mean(pairs.map((p) => p[1])));
  if (Math.abs(d) < MIN_D) return undefined;
  if (base > 0 && Math.abs(diff) / base < MIN_REL) return undefined;
  const [lowLabel] = driver.m.split?.(med) ?? [`on days with less ${driver.m.label}`];
  const [verb, more, less] = outcome.m.verb;
  const text = `${cap(lowLabel)} you ${verb} ${outcome.m.fmt(Math.abs(diff))} ${diff > 0 ? more : less}`;
  return {
    key: `${driver.src.module}.${driver.m.id}>${outcome.src.module}.${outcome.m.id}`,
    driver: { module: driver.src.module, metric: driver.m.id },
    outcome: { module: outcome.src.module, metric: outcome.m.id },
    text,
    n: pairs.length,
    low,
    high,
    d,
    strength: Math.abs(d) * Math.sqrt(pairs.length),
  };
}

/** Every cross-module pair worth showing, strongest first. One insight per driver→outcome-module pair. */
export function findInsights(sources: Source[]): Insight[] {
  const out: Insight[] = [];
  for (const ds of sources) {
    for (const dm of ds.metrics.filter((m) => m.driver)) {
      for (const os of sources) {
        if (os.module === ds.module) continue;
        let best: Insight | undefined;
        for (const om of os.metrics) {
          const r = compare({ src: ds, m: dm }, { src: os, m: om });
          if (r && (!best || r.strength > best.strength)) best = r;
        }
        if (best) out.push(best);
      }
    }
  }
  return out.sort((a, b) => b.strength - a.strength);
}

/** The insight for Today this week: rotates through the top three by week so it stays fresh but stable. */
export function weeklyPick(insights: Insight[], weekIndex: number): Insight | undefined {
  const top = insights.slice(0, 3);
  return top.length ? top[weekIndex % top.length] : undefined;
}
