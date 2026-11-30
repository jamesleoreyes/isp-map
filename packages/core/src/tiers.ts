/**
 * Speed tiers, in Mbps. A profile keeps, for each group, the highest tier a
 * location's offers reach. Tier 0 means no offer in the group, and tier 1
 * any offer at all (0.2 Mbps is the FCC's floor). Above that, tier n + 1
 * means at least the n-th threshold. The pipeline's SQL is generated from
 * these lists, so they are the one place the tiers are written.
 */
export const DOWN_THRESHOLDS = [0.2, 25, 100, 250, 1000, 2000] as const;
export const UP_THRESHOLDS = [0.2, 3, 20, 100, 500] as const;

/** Tiers fit in 3 bits each. */
export const MAX_DOWN_TIER = DOWN_THRESHOLDS.length;
export const MAX_UP_TIER = UP_THRESHOLDS.length;

/** The tier an offer of this speed reaches: 1 for any offer, up to the list's length. */
export function tierOf(thresholds: readonly number[], mbps: number): number {
  let tier = 1;
  for (let i = 1; i < thresholds.length; i++) {
    if (mbps >= (thresholds[i] ?? Number.POSITIVE_INFINITY)) tier = i + 1;
  }
  return tier;
}

export function downTier(mbps: number): number {
  return tierOf(DOWN_THRESHOLDS, mbps);
}

export function upTier(mbps: number): number {
  return tierOf(UP_THRESHOLDS, mbps);
}

/** The slowest speed a tier stands for, or 0 for tier 0 and below. */
export function tierFloor(thresholds: readonly number[], tier: number): number {
  if (tier <= 0) return 0;
  return thresholds[Math.min(tier, thresholds.length) - 1] ?? 0;
}

/** How a tier reads in the filter bar and the panels: "Any", "100", "1 Gig". */
export function tierLabel(thresholds: readonly number[], tier: number): string {
  if (tier <= 1) return "Any";
  const mbps = tierFloor(thresholds, tier);
  return mbps >= 1000 ? `${mbps / 1000} Gig` : String(mbps);
}
