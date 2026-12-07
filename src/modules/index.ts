import type { AnyModule } from '../core/module';
import { money } from './money';
import { train } from './train';

/** Every module, in default order. Hooks run in this order on every render: never reorder at runtime. */
export const MODULES: AnyModule[] = [money, train];

export const moduleById = (id: string) => MODULES.find((m) => m.id === id);
