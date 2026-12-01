import {
  type Filter,
  filterGroups,
  filterMinDown,
  filterMinUp,
} from "./filter.ts";
import type { Group } from "./tech.ts";
import { downTier, upTier } from "./tiers.ts";

/** One plan as a provider's FCC broadband label states it. */
export type LabeledPlan = {
  name: string;
  group: Group;
  /** The speeds the plan is sold as, in Mbps. */
  down: number;
  up: number;
  /** The label's monthly price, in US dollars. */
  monthly: number;
  /**
   * When the provider's labels list the plan at several prices, by an area
   * they don't name: the highest. The monthly price is then the lowest.
   */
  upTo?: number;
  /** When that price is introductory: for how many months, and the price after. */
  intro?: { months: number; after: number };
};

/** A provider's labeled plans, where they were read, and when. */
export type ProviderPrices = {
  ispId: number;
  /** The page the labels were read from. */
  source: string;
  /** The day they were read, as YYYY-MM-DD. */
  checked: string;
  /** Where the labels hold, for a provider that labels by area. */
  area?: string;
  plans: readonly LabeledPlan[];
};

/** The price limits the filter offers, in US dollars a month. */
export const PRICE_LIMITS = [50, 75, 100] as const;

/**
 * Whether a plan meets a filter's technologies and speeds, read in the
 * map's tiers. A geostationary plan is high latency.
 */
export function planMeets(plan: LabeledPlan, filter: Filter): boolean {
  if (!filterGroups(filter).includes(plan.group)) return false;
  if (filter.lowLatency && plan.group === "geoSatellite") return false;
  return (
    downTier(plan.down) >= filterMinDown(filter) &&
    upTier(plan.up) >= filterMinUp(filter)
  );
}

/** The cheapest of these plans, or null if there are none. */
export function cheapest(plans: readonly LabeledPlan[]): LabeledPlan | null {
  let best: LabeledPlan | null = null;
  for (const plan of plans) {
    if (!best || plan.monthly < best.monthly) best = plan;
  }
  return best;
}

/**
 * The plan a price is quoted from: the cheapest that meets the filter, in
 * these groups, or else the cheapest in them at all.
 */
export function quotedPlan(
  prices: ProviderPrices,
  filter: Filter,
  groups: readonly Group[],
): { plan: LabeledPlan; meets: boolean } | null {
  const inGroups = prices.plans.filter((plan) => groups.includes(plan.group));
  const meeting = cheapest(inGroups.filter((plan) => planMeets(plan, filter)));
  if (meeting) return { plan: meeting, meets: true };
  const any = cheapest(inGroups);
  return any ? { plan: any, meets: false } : null;
}
