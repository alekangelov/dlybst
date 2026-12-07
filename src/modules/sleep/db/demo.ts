import { addDays, weekdayMon, type ISODate } from '../../../core/dates';
import { resolveNight } from '../domain/time';
import type { Nap, Night } from '../domain/types';

/** Deterministic pseudo-random so the demo looks the same every time. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/**
 * ~70 nights ending today. Weeknights ~22:55 → 06:55 with the odd late one,
 * Friday/Saturday nights later and longer, a few gaps, a few naps, quality tracking duration.
 * Ids are prefixed "demo-".
 */
export function demoData(today: ISODate, now: number): { nights: Night[]; naps: Nap[] } {
  const r = rng(7);
  const jitter = (span: number) => Math.round((r() + r() - 1) * span);
  const nights: Night[] = [];
  const naps: Nap[] = [];
  for (let i = 70; i >= 0; i--) {
    const date = addDays(today, -i);
    if (i > 7 && r() < 0.06) continue; // forgot to log
    const free = weekdayMon(date) >= 5; // woke Sat/Sun
    const short = !free && (i > 7 ? r() < 0.12 : i === 4); // a late weeknight (one in the last week)
    const bed = free ? 30 + jitter(40) : short ? 50 + jitter(30) : 22 * 60 + 55 + jitter(25);
    const wake = free ? 8 * 60 + 40 + jitter(40) : 6 * 60 + 55 + jitter(12);
    const { bedAt, wakeAt } = resolveNight(date, bed, wake);
    if (wakeAt > now) continue;
    const hours = (wakeAt - bedAt) / 3600e3;
    const quality = Math.max(1, Math.min(5, Math.round(hours - 3.6 + (r() - 0.5) * 1.4)));
    nights.push({ id: `demo-n${i}`, date, bedAt, wakeAt, createdAt: wakeAt + 10 * 60e3, ...(r() < 0.8 ? { quality } : {}) });
    if ((short || free) && r() < 0.25) naps.push({ id: `demo-p${i}`, date, minutes: [20, 25, 30, 45][Math.floor(r() * 4)]!, createdAt: wakeAt + 7 * 3600e3 });
  }
  return { nights, naps };
}
