import type { LabeledPlan } from "../pricing.ts";

/** The day the labels below were read. */
export const CHECKED = "2026-11-30";

/** A plan as its label lists it: name, technology, speeds in Mbps, and monthly price. */
export function plan(
  name: string,
  group: LabeledPlan["group"],
  down: number,
  up: number,
  monthly: number,
  intro?: LabeledPlan["intro"],
): LabeledPlan {
  return intro
    ? { name, group, down, up, monthly, intro }
    : { name, group, down, up, monthly };
}

/** A plan whose labels list it at prices from `low` to `high`, by an area they don't name. */
export function ranged(
  name: string,
  group: LabeledPlan["group"],
  down: number,
  up: number,
  low: number,
  high: number,
): LabeledPlan {
  return { name, group, down, up, monthly: low, upTo: high };
}
