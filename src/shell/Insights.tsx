import type { AppSettings } from '../core/db';
import type { Live } from './state';

/** Best cross-module insight, surfaced on Today once a week. (Filled in by the insights step.) */
export function WeeklyInsight(_: { live: Live[]; today: string; s: AppSettings }) {
  return null;
}

/** All insights with enough data (Stats → Overview). */
export function InsightsList(_: { live: Live[]; today: string }) {
  return null;
}
