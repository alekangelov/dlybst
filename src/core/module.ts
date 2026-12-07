import type { LucideIcon } from 'lucide-react';
import type { ComponentType, FC, ReactNode } from 'react';
import type { ISODate } from './dates';
import type { ModuleId } from './ids';

export type { ModuleId } from './ids';

/** One of the day's "dos" (feeds the day ring). */
export interface Todo {
  done: boolean;
  label: string;
}

/** App-wide milestone shape (Trophies, Celebrate). Ids are unique across modules. */
export interface AppMilestone {
  id: string;
  module: ModuleId;
  title: string;
  detail: string;
  unlocked: boolean;
  /** 0..1 towards unlocking. */
  progress: number;
}

/** A daily number a module offers to cross-module insights. */
export interface MetricDef {
  id: string;
  /** Plain noun for lists: "sleep", "spend", "mood". */
  label: string;
  /** Formats a difference in this metric: "€18", "0.4 points", "22 min". */
  fmt: (v: number) => string;
  /** Outcome wording: [verb, word when higher, word when lower] → "you spent €18 more". */
  verb: [string, string, string];
  /** Can be the cause side of a comparison (sleep hours, trained, social). */
  driver?: boolean;
  /**
   * Driver buckets as adverbial phrases, low first: (median) → ["after nights under 6.5 h", "after 6.5 h or more"],
   * ["on rest days", "on training days"]. 0/1 metrics split 0 vs 1; others below vs at-or-above the median.
   */
  split?: (median: number) => [string, string];
}

export interface AddType {
  id: string;
  label: string;
}

export interface AddProps {
  type: string;
  onDone: () => void;
}

/**
 * A module plugs into the shell through this contract. `M` is its live model.
 * Only `Card`, `AddForm` and this definition are in the main bundle; `Screens`/`Stats` are lazy.
 */
export interface ModuleDef<M = unknown> {
  id: ModuleId;
  name: string;
  icon: LucideIcon;
  /** One line for onboarding and settings. */
  blurb: string;

  /** Seeds defaults on first boot (idempotent). */
  seed?(): Promise<void>;
  /** Live data + derived numbers. Called on every render of the shell, in a fixed order. */
  useModel(): M | undefined;
  /** True while the module's own short setup hasn't been done. */
  needsSetup?(m: M): boolean;

  /** Today card with one hero. */
  Card: FC<{ m: M }>;
  /** Life tile: hero value + small caption. */
  tile(m: M): { value: ReactNode; label: string };
  /** `daily` metric id drawn as a 14-day spark on the Life tile (0/1 metrics as dots). */
  spark?: string;
  /** Bigger = needs you now (orders Today). 0 = calm. */
  urgency?(m: M): number;

  addTypes?: AddType[];
  AddForm?: ComponentType<AddProps & { m: M }>;

  /** Everything under #/life/<id>/… (lazy). */
  Screens: ComponentType<{ path: string[]; m: M }>;
  /** Stats tab section (lazy). */
  Stats?: ComponentType<{ m: M }>;
  /** Module settings shown in app Settings → module (lazy). Defaults to Screens at path ["settings"]. */
  settingsPath?: string;

  todo?(m: M): Todo[];
  /** Current week's score, 0..100. */
  weekScore?(m: M): { score: number; label: string } | undefined;
  milestones?(m: M): AppMilestone[];
  metrics?(m: M): MetricDef[];
  /** Metric values per day in [from, to]. */
  daily?(m: M, from: ISODate, to: ISODate): Map<ISODate, Record<string, number>>;

  /** Legacy backup import (bdgt/wrk). Returns rows imported. Throws a readable error. */
  importLegacy?: {
    label: string;
    /** Validates without writing; throws a readable error. Returns a short summary for the confirm ("284 transactions"). */
    check(text: string): string;
    run(text: string): Promise<number>;
  };
  /** Fills the module with believable sample data (screenshots, trying it out). */
  demo?(): Promise<void>;
  /** Wipes this module's tables. */
  clear(): Promise<void>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyModule = ModuleDef<any>;

export const defineModule = <M,>(m: ModuleDef<M>): ModuleDef<M> => m;
