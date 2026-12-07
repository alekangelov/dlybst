import { createContext, useContext, useSyncExternalStore } from 'react';

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export const useHash = () => useSyncExternalStore(subscribe, () => window.location.hash);

/** Current route as path segments, e.g. "#/life/money/budget" → ["life","money","budget"]. Query strings stay on the last segment. */
export function useRoute(): string[] {
  return splitHash(useHash());
}

export const splitHash = (hash: string) => hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(safeDecode);

/** Route segments without query strings. */
export const clean = (route: string[]) => route.map((seg) => seg.split('?')[0] ?? '').filter(Boolean);

/** A stray "%" (e.g. "#/add?kcal=50%") must not crash the app. */
export function safeDecode(seg: string): string {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

export const href = (path: string) => `#/${path}`;

export function go(path: string): void {
  window.location.hash = href(path);
  window.scrollTo(0, 0);
}

/** The query part of a location hash: "#/add/sleep?bed=23:10" → URLSearchParams. */
export const hashQuery = (hash = window.location.hash) => new URLSearchParams(hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '');

/** Drops the query string from the current hash without a navigation. */
export function stripQuery(): void {
  const h = window.location.hash;
  const i = h.indexOf('?');
  if (i >= 0) history.replaceState(history.state, '', `${location.pathname}${location.search}${h.slice(0, i)}`);
}

/**
 * Modules write links as if they were the whole app ("budget", "settings/goals").
 * A Base maps those to app routes ("life/money/budget"). Kit links (Header back, LinkRow) read it from context.
 */
export interface Base {
  /** module-relative path → app path */
  to: (path: string) => string;
}
export const rootBase: Base = { to: (p) => p };
export const BaseContext = createContext<Base>(rootBase);
export const useBase = () => useContext(BaseContext);

/** Base for a module mounted at life/<id>, with optional aliases for its first segment (e.g. add → add/expense). */
export function moduleBase(id: string, alias: Record<string, string> = {}): Base {
  return {
    to(path) {
      const [head = '', ...rest] = path.split('/');
      const [seg = '', q] = head.split('?');
      const query = q !== undefined ? `?${q}` : '';
      if (seg in alias) return [`${alias[seg]}${query}`, ...rest].join('/');
      return [`life/${id}`, ...(seg || query ? [`${seg}${query}`] : []), ...rest].join('/').replace(/\/\?/, '?');
    },
  };
}
