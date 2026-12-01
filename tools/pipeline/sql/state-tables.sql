-- A state's residential offers, each with its group, its profile slot and
-- its tiers. The CASE expressions and the bit packing are written from
-- packages/core (src/fragments.ts).
CREATE OR REPLACE TABLE offers AS
SELECT
  provider_id,
  brand_name,
  location_id,
  tech,
  down,
  up,
  low_latency,
  block_geoid,
  h3,
  {{group_of_tech}} AS grp,
  {{slot_of_offer}} AS slot,
  {{down_tier}} AS down_tier,
  {{up_tier}} AS up_tier
FROM read_parquet({{parquet_glob}});

-- One row per location: its cell, its block, and its profile over every
-- provider. A location with only "Other" service has the empty profile.
CREATE OR REPLACE TABLE locations AS
WITH per_slot AS (
  SELECT location_id, slot, max(down_tier) AS down_tier, max(up_tier) AS up_tier
  FROM offers
  WHERE slot IS NOT NULL
  GROUP BY ALL
),
profiles AS (
  SELECT location_id, bit_or({{pack_bits}}) AS profile
  FROM per_slot
  GROUP BY ALL
)
SELECT
  l.location_id,
  l.h3,
  l.block_geoid,
  coalesce(p.profile, 0)::BIGINT AS profile
FROM (
  SELECT location_id, min(h3) AS h3, min(block_geoid) AS block_geoid
  FROM offers
  GROUP BY ALL
) AS l
LEFT JOIN profiles AS p USING (location_id);

-- Each ground provider's own profile at each location it serves.
CREATE OR REPLACE TABLE isp_locations AS
WITH per_slot AS (
  SELECT location_id, provider_id, slot, max(down_tier) AS down_tier, max(up_tier) AS up_tier
  FROM offers
  WHERE slot IN ({{terrestrial_slots}})
  GROUP BY ALL
)
SELECT location_id, provider_id, bit_or({{pack_bits}}) AS profile
FROM per_slot
GROUP BY ALL;

-- Each location's mix: every ground provider that serves it, with that
-- provider's own profile there. Homes that share a mix in a cell give every
-- answer together, so a share over several providers sums exactly.
CREATE OR REPLACE TABLE location_mixes AS
SELECT
  location_id,
  list({'isp_id': provider_id, 'profile': profile} ORDER BY provider_id) AS members
FROM isp_locations
GROUP BY ALL;
