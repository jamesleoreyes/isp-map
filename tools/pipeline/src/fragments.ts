import {
  bbBestSql,
  bbMatchSql,
  DOWN_THRESHOLDS,
  groupCaseSql,
  packBitsSql,
  SATELLITE_SLOTS,
  SLOTS,
  slotCaseSql,
  TERRESTRIAL_GROUP_MASK,
  TERRESTRIAL_SLOT_MASK,
  TERRESTRIAL_SLOTS,
  tierCaseSql,
  UP_THRESHOLDS,
} from "@isp-map/core";

/**
 * The pipeline's {{placeholders}}, written from packages/core so the tiers,
 * the slots and the profile's bits are defined once (core's sql.ts).
 */

export function bbMacros(): string[] {
  return [
    `CREATE OR REPLACE MACRO bb_match(p, mask, d, u) AS (\n    ${bbMatchSql()}\n)`,
    `CREATE OR REPLACE MACRO bb_best(p, mask, u) AS (${bbBestSql()})`,
  ];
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
  group_of_tech: groupCaseSql("tech"),
  slot_of_offer: slotCaseSql("tech", "low_latency"),
  down_tier: tierCaseSql("down", DOWN_THRESHOLDS),
  up_tier: tierCaseSql("up", UP_THRESHOLDS),
  pack_bits: packBitsSql("down_tier", "up_tier", "slot"),
  terrestrial_slots: TERRESTRIAL_SLOTS.join(", "),
  satellite_slots: SATELLITE_SLOTS.join(", "),
  untwinned_slots: UNTWINNED_SLOTS.join(", "),
  terrestrial_mask: String(TERRESTRIAL_SLOT_MASK),
  terrestrial_group_mask: String(TERRESTRIAL_GROUP_MASK),
};
