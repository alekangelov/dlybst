import { inLabel, isDue, needsWarn, type Row } from './items';

export interface CardInfo {
  /** Hero value (one item's name, "3 things due", "All done"). */
  hero: string;
  /** Small muted words beside the hero ("· 2 days late", "due"). */
  label?: string;
  sub: string;
  /** Nothing overdue or due today. */
  done: boolean;
  warn: boolean;
  /** Items overdue or due today, most late first. */
  due: Row[];
}

/** First few names, then "+N". */
export function nameList(rows: Row[], max = 3): string {
  const names = rows.slice(0, max).map((r) => r.item.name);
  return rows.length > max ? `${names.join(', ')} +${rows.length - max}` : names.join(', ');
}

/** The Today card: the single most urgent thing, a count when several, or the next thing when calm. */
export function cardInfo(rows: Row[]): CardInfo {
  const due = rows.filter((r) => isDue(r.status)).sort((a, b) => a.status.days - b.status.days || a.item.name.localeCompare(b.item.name));
  const warn = needsWarn(rows);
  if (due.length === 0) {
    const next = rows[0];
    return { hero: 'All done', sub: next ? `Next: ${next.item.name} ${inLabel(next.status.days)}` : 'Nothing scheduled', done: true, warn, due };
  }
  if (due.length === 1) {
    const r = due[0]!;
    const late = -r.status.days;
    const then = rows.find((x) => !isDue(x.status));
    return {
      hero: r.item.name,
      label: late > 0 ? `· ${late} ${late === 1 ? 'day' : 'days'} late` : 'due',
      sub: then ? `Then: ${then.item.name} ${inLabel(then.status.days)}` : 'Nothing else scheduled',
      done: false,
      warn,
      due,
    };
  }
  return { hero: `${due.length} things due`, sub: nameList(due), done: false, warn, due };
}

/** 0 calm … 90 now. */
export function urgencyOf(rows: Row[]): number {
  const due = rows.filter((r) => isDue(r.status));
  if (due.some((r) => r.status.days < -7)) return 80;
  if (due.some((r) => r.status.days < 0)) return 70;
  if (due.length) return 50;
  return needsWarn(rows) ? 30 : 0;
}
