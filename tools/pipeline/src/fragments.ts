import {
  DOWN_THRESHOLDS,
  SATELLITE_SLOTS,
  SLOT_BITS,
  SLOTS,
  slotOf,
  TECH_GROUP_INDEX,
  TERRESTRIAL_GROUP_MASK,
  TERRESTRIAL_SLOT_MASK,
  TERRESTRIAL_SLOTS,
  UP_THRESHOLDS,
} from "@isp-map/core";

/**
 * SQL written from packages/core, so the tiers, the slots and the profile's
 * bits are defined once. The pipeline's .sql files take these as
 * {{placeholders}}; the database's bb_match is written from bbMatchBody too.
 */

/** A speed column's tier: 1 for any offer, up to the list's length. */
export function tierCase(
  column: string,
  thresholds: readonly number[],
): string {
  const whens: string[] = [];
  for (let i = thresholds.length - 1; i >= 1; i--) {
    whens.push(`WHEN ${column} >= ${thresholds[i]} THEN ${i + 1}`);
  }
  return `(CASE ${whens.join(" ")} ELSE 1 END)`;
}

/** A technology column's group index, or NULL for "Other" and unknown codes. */
export function groupCase(tech: string): string {
  const whens = TECH_GROUP_INDEX.map(
    ([code, group]) => `WHEN ${code} THEN ${group}`,
  );
  return `(CASE ${tech} ${whens.join(" ")} END)`;
}

/** An offer's profile slot, from its technology and latency, as core's slotOf decides it. */
export function slotCase(tech: string, lowLatency: string): string {
  const whens = TECH_GROUP_INDEX.map(([code]) => {
    const fast = slotOf(code, true);
    const slow = slotOf(code, false);
    const slot =
      fast === slow
        ? String(fast)
        : `(CASE WHEN ${lowLatency} THEN ${fast} ELSE ${slow} END)`;
    return `WHEN ${code} THEN ${slot}`;
  });
  return `(CASE ${tech} ${whens.join(" ")} END)`;
}

/** One slot's tiers moved into their bits; OR them over the slots for a profile. */
export function packBits(down: string, up: string, slot: string): string {
  return `((${down}::BIGINT << (${SLOT_BITS} * ${slot})) | (${up}::BIGINT << (${SLOT_BITS} * ${slot} + 3)))`;
}

/** The test bb_match makes, over a profile p, a slot mask and the two tier floors. */
export function bbMatchBody(p = "p", mask = "mask", d = "d", u = "u"): string {
  return SLOTS.map((_, i) => {
    const shift = i * SLOT_BITS;
    const down = shift === 0 ? `(${p} & 7)` : `((${p} >> ${shift}) & 7)`;
    const up = `((${p} >> ${shift + 3}) & 7)`;
    return `((${mask} & ${1 << i}) <> 0 AND ${down} >= greatest(${d}, 1) AND ${up} >= ${u})`;
  }).join("\n    OR ");
}

export function bbMatchMacro(): string {
  return `CREATE OR REPLACE MACRO bb_match(p, mask, d, u) AS (\n    ${bbMatchBody()}\n);`;
}

/** Low-latency slots with no high-latency twin, whose high-latency offers the profile can't tell apart. */
const UNTWINNED_SLOTS = SLOTS.flatMap((slot, i) =>
  slot.highLatency ||
  SLOTS.some((other) => other.group === slot.group && other.highLatency)
    ? []
    : [i],
);

/** Every placeholder the state and national SQL share. */
export const FRAGMENTS: Readonly<Record<string, string>> = {
  group_of_tech: groupCase("tech"),
  slot_of_offer: slotCase("tech", "low_latency"),
  down_tier: tierCase("down", DOWN_THRESHOLDS),
  up_tier: tierCase("up", UP_THRESHOLDS),
  pack_bits: packBits("down_tier", "up_tier", "slot"),
  terrestrial_slots: TERRESTRIAL_SLOTS.join(", "),
  satellite_slots: SATELLITE_SLOTS.join(", "),
  untwinned_slots: UNTWINNED_SLOTS.join(", "),
  terrestrial_mask: String(TERRESTRIAL_SLOT_MASK),
  terrestrial_group_mask: String(TERRESTRIAL_GROUP_MASK),
};
