import type { Dexie } from 'dexie';

/**
 * A view of the shared database in which a module's tables keep their short names:
 * `view.transactions` is the `money_transactions` table, `view.table('goals')` is `money_goals`.
 * Everything else (transaction(), open(), …) is the real database.
 */
export function scoped<T>(db: Dexie, prefix: string, names: readonly string[]): T {
  const own = new Set(names);
  const full = (n: string) => (own.has(n) ? `${prefix}_${n}` : n);
  return new Proxy(db, {
    get(target, prop) {
      if (typeof prop === 'string' && own.has(prop)) return target.table(full(prop));
      if (prop === 'table') return (n: string) => target.table(full(n));
      if (prop === 'tables') return names.map((n) => target.table(full(n)));
      const v = Reflect.get(target, prop, target) as unknown;
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v;
    },
  }) as unknown as T;
}

/** Dexie store specs with every name prefixed. */
export const prefixStores = (prefix: string, stores: Record<string, string>) =>
  Object.fromEntries(Object.entries(stores).map(([k, v]) => [`${prefix}_${k}`, v]));
