import { toISODate } from '../domain/week';
import type { DayLog, Ride, SessionTemplate, Workout } from './schema';

/** Small deterministic PRNG so demo data is stable across loads. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const BASE: Record<string, number> = {
  bench: 80, ohp: 50, 'incline-db': 28, lateral: 10, pushdown: 30, 'cable-fly': 15, pullup: 10, row: 70, 'face-pull': 25, 'ez-curl': 30,
  hammer: 16, 'straight-arm': 25, squat: 100, rdl: 90, 'leg-curl': 45, calf: 80, 'cable-crunch': 40,
};

/** ~10 weeks of lifting (3–4 a week), rides and food/weight logs ending yesterday. */
export function demoTrain(templates: SessionTemplate[], now = new Date()): { workouts: Workout[]; rides: Ride[]; days: DayLog[] } {
  const r = rng(7);
  const workouts: Workout[] = [];
  const rides: Ride[] = [];
  const days: DayLog[] = [];
  const order = templates.map((t) => t.id);
  let q = 0;
  const DAYS = 70;
  for (let i = DAYS; i >= 1; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    d.setHours(18, 0, 0, 0);
    const date = toISODate(d);
    const dow = (d.getDay() + 6) % 7;
    const week = Math.floor((DAYS - i) / 7);
    // Lift Mon/Wed/Fri (+ Sat sometimes), ride Tue/Thu/Sun.
    if ((dow === 0 || dow === 2 || dow === 4 || (dow === 5 && r() < 0.4)) && r() > 0.08 && order.length) {
      const t = templates.find((x) => x.id === order[q % order.length])!;
      q++;
      const start = d.getTime();
      workouts.push({
        id: `demo-w-${date}`,
        templateId: t.id,
        name: t.name,
        legDay: t.legDay,
        startedAt: start,
        endedAt: start + (55 + Math.round(r() * 20)) * 60_000,
        items: t.items.map((it) => {
          const w = Math.round(((BASE[it.exerciseId] ?? 20) * (1 + week * 0.012)) / 1.25) * 1.25;
          return {
            ...it,
            unit: 'kg' as const,
            log: Array.from({ length: it.sets }, (_, k) => ({ weightKg: w, reps: Math.max(it.repMin, it.repMax - (k > 1 ? 1 : 0) - (r() < 0.2 ? 1 : 0)), done: true, at: start + k * 120_000, rir: k === it.sets - 1 ? 1 : 2 })),
          };
        }),
      });
    }
    if (dow === 1 || dow === 3 || dow === 6) {
      if (r() > 0.15) rides.push({ id: `demo-r-${date}`, date, type: dow === 3 ? (r() < 0.5 ? 'tempo' : 'vo2') : 'z2', minutes: dow === 6 ? 90 : 45 + Math.round(r() * 3) * 5 });
    }
    if (r() > 0.1) {
      days.push({
        date,
        weightKg: Math.round((82.4 - (DAYS - i) * 0.025 + (r() - 0.5) * 0.8) * 10) / 10,
        kcal: Math.round(2150 + (dow >= 5 ? 350 : 0) + (r() - 0.5) * 500),
        proteinG: Math.round(140 + (r() - 0.5) * 40),
      });
    }
  }
  return { workouts, rides, days };
}
