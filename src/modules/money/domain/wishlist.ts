import type { Cents } from './money';
import type { Wish } from './types';

export const COOL_OFF_MS = 48 * 3600 * 1000;

export const isReady = (w: Wish, now: number) => w.status === 'waiting' && now >= w.until;

export function newWish(id: string, name: string, amount: Cents, now: number, categoryId?: string, hours = 48): Wish {
  return { id, name, amount: Math.abs(amount), createdAt: now, until: now + hours * 3600 * 1000, status: 'waiting', ...(categoryId ? { categoryId } : {}) };
}

/** "Ready in 31h", "Ready in 12m", "Ready". */
export function readyIn(w: Wish, now: number): string {
  const ms = w.until - now;
  if (ms <= 0) return 'Ready to decide';
  const h = Math.floor(ms / 3_600_000);
  if (h >= 1) return `Ready in ${h}h`;
  return `Ready in ${Math.max(1, Math.ceil(ms / 60_000))}m`;
}

export function wishStats(ws: Wish[]): { savedByWaiting: Cents; skipped: number; bought: number; waiting: number } {
  let savedByWaiting = 0;
  let skipped = 0;
  let bought = 0;
  let waiting = 0;
  for (const w of ws) {
    if (w.status === 'skipped') {
      savedByWaiting += w.amount;
      skipped++;
    } else if (w.status === 'bought') bought++;
    else waiting++;
  }
  return { savedByWaiting, skipped, bought, waiting };
}
