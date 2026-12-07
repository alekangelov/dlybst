import { type Entry, type Mood, TEXT_HARD_LIMIT } from './types';

/** One line: newlines and runs of whitespace collapse to single spaces; trimmed; capped. */
export function cleanText(s: string): string {
  return s.replace(/\s+/g, ' ').trim().slice(0, TEXT_HARD_LIMIT);
}

/** "#Work Out " → "work-out". Empty string when nothing usable is left. */
export function normalizeTag(s: string): string {
  return s
    .trim()
    .replace(/^#+/, '')
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}_-]/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
}

/** Normalised, unique, in first-seen order. */
export function cleanTags(tags: readonly string[]): string[] {
  const out: string[] = [];
  for (const t of tags) {
    const n = normalizeTag(t);
    if (n && !out.includes(n)) out.push(n);
  }
  return out;
}

export const isMood = (v: unknown): v is Mood => v === 1 || v === 2 || v === 3 || v === 4 || v === 5;

/** An entry worth keeping: some text or a mood. */
export const hasContent = (e: { text: string; mood?: Mood }) => cleanText(e.text).length > 0 || e.mood !== undefined;

export const MOOD_LABELS: Record<Mood, string> = { 1: 'Rough', 2: 'Low', 3: 'Okay', 4: 'Good', 5: 'Great' };

/** Tags most recently used first (by entry date), unique, at most `limit`. */
export function recentTags(entries: readonly Entry[], limit = 8): string[] {
  const out: string[] = [];
  const sorted = [...entries].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  for (const e of sorted) {
    for (const t of e.tags) {
      if (!out.includes(t)) out.push(t);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

/**
 * Filters entries by a search string (case-insensitive). Every word must match the text or a tag;
 * a word starting with '#' only matches tags (by prefix).
 */
export function searchEntries(entries: readonly Entry[], q: string): Entry[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...entries];
  return entries.filter((e) => {
    const text = e.text.toLowerCase();
    return words.every((w) => {
      if (w.startsWith('#')) {
        const t = normalizeTag(w);
        return !t || e.tags.some((x) => x.startsWith(t));
      }
      return text.includes(w) || e.tags.some((x) => x.includes(w));
    });
  });
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export interface MonthGroup {
  /** 'YYYY-MM' */
  key: string;
  /** "December 2026" */
  label: string;
  entries: Entry[];
}

/** Newest month first; entries inside newest first. */
export function groupByMonth(entries: readonly Entry[]): MonthGroup[] {
  const sorted = [...entries].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const out: MonthGroup[] = [];
  for (const e of sorted) {
    const key = e.date.slice(0, 7);
    let g = out.at(-1);
    if (!g || g.key !== key) {
      g = { key, label: `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`, entries: [] };
      out.push(g);
    }
    g.entries.push(e);
  }
  return out;
}

/** Shortens a line for tight spots, cutting at a word boundary when one is close. */
export function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:–-]+$/, '')}…`;
}
