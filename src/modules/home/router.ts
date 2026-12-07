import { go as coreGo, href as coreHref, moduleBase, useRoute as useAppRoute } from '../../core/router';

export { safeDecode } from '../../core/router';

/** This module lives at #/life/home; its "add" is the shared Add sheet. */
export const base = moduleBase('home', { add: 'add/chore' });
export const href = (path: string) => coreHref(base.to(path));
export function go(path: string): void {
  coreGo(base.to(path));
}

/** Route inside the module, e.g. #/life/home/item/abc → ["item","abc"]. */
export function useRoute(): string[] {
  const r = useAppRoute();
  return r[0] === 'life' && r[1] === 'home' ? r.slice(2) : r;
}
