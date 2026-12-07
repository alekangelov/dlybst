import { go as coreGo, href as coreHref, moduleBase, useRoute as useAppRoute } from '../../core/router';

export { safeDecode } from '../../core/router';

/** This module lives at #/life/people; its "add" is the shared Add sheet. */
export const base = moduleBase('people', { add: 'add/contact' });
export const href = (path: string) => coreHref(base.to(path));
export function go(path: string): void {
  coreGo(base.to(path));
}

/** Route inside the module, e.g. #/life/people/person/abc → ["person","abc"]. */
export function useRoute(): string[] {
  const r = useAppRoute();
  return r[0] === 'life' && r[1] === 'people' ? r.slice(2) : r;
}
