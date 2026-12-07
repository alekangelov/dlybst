import { addDays, weekdayMon } from '../../../core/dates';
import { yearsAgo } from '../domain/stats';
import type { Entry, ISODate, Mood } from '../domain/types';

/** Small deterministic PRNG so the demo looks the same every time. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LINES: Record<string, string[]> = {
  work: ['Shipped the release, finally.', 'Long meetings, but the plan is clear now.', 'Good focus block this morning.', 'Deadline moved, breathing again.', 'Helped a colleague untangle a bug.', 'Quiet day at work, cleared the inbox.', 'Presentation went better than expected.'],
  family: ['Dinner with Mum and Dad.', 'Called my sister for an hour.', 'Pancakes with the kids.', 'Board games after dinner.', 'Grandma’s birthday, lots of stories.'],
  gym: ['Squats felt strong today.', 'Short session, still went.', 'New bench PR.', 'Easy gym day, mostly mobility.'],
  outdoors: ['Long walk by the river.', 'Bike ride in the sun.', 'Hiked up the hill before lunch.', 'Coffee in the park.', 'First frost on the grass this morning.'],
  tired: ['Slept badly, dragged through the day.', 'Early night needed.', 'Running on coffee.'],
  none: ['Read on the sofa all evening.', 'Cooked something new, it worked.', 'Nothing special, and that was fine.', 'Sorted the cupboard at last.', 'Good chat with a friend.', 'Rainy day, stayed in.'],
};

const pick = <T,>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;

/**
 * ~70 days ending yesterday (today is left for you to write), ~85% of days written, moods 2–5 trending up
 * with weekends a little higher, a handful of tags, and one entry exactly a year ago so "On this day" shows.
 */
export function demoEntries(today: ISODate, now = Date.now()): Entry[] {
  const r = mulberry32(20261207);
  const out: Entry[] = [];
  const DAYS = 70;
  for (let i = DAYS; i >= 1; i--) {
    const date = addDays(today, -i);
    // The last 12 days are all written, so a streak shows.
    if (i > 12 && r() < 0.15) continue;
    const dow = weekdayMon(date);
    const weekend = dow >= 5;
    const trend = 3 + ((DAYS - i) / DAYS) * 0.8;
    const raw = trend + (weekend ? 0.5 : 0) + (r() - 0.5) * 2;
    const mood = Math.max(2, Math.min(5, Math.round(raw))) as Mood;
    const tags: string[] = [];
    if (!weekend && r() < 0.65) tags.push('work');
    if ((dow === 0 || dow === 2 || dow === 4) && r() < 0.7) tags.push('gym');
    if (weekend && r() < 0.55) tags.push('family');
    if (r() < (weekend ? 0.5 : 0.12)) tags.push('outdoors');
    if (mood <= 2 && r() < 0.8) tags.push('tired');
    const theme = tags.length ? pick(r, tags) : 'none';
    const text = pick(r, LINES[theme]!);
    out.push({ date, text, tags, ...(r() < 0.06 ? {} : { mood }), updatedAt: now - i * 86_400_000 });
  }
  out.push({ date: yearsAgo(today, 1), text: 'First day of the new job. Nervous, but it went well.', mood: 4, tags: ['work'], updatedAt: now - 365 * 86_400_000 });
  return out;
}
