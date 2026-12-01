-- A state's share of the national tables, at resolution 8. Each location is
-- in one state, so the national build only has to add states together. An
-- ISP is the FCC's provider id; 0 stands for every provider together.

-- Homes per cell.
COPY (
  SELECT h3, count(*)::INTEGER AS homes
  FROM locations
  GROUP BY ALL
) TO {{cells}} (FORMAT parquet, COMPRESSION zstd);

-- Homes per profile per cell: every provider together, then each ground
-- provider alone.
COPY (
  SELECT h3, 0 AS provider_id, profile, count(*)::INTEGER AS homes
  FROM locations
  GROUP BY ALL
  UNION ALL
  SELECT l.h3, i.provider_id, i.profile, count(*)::INTEGER AS homes
  FROM isp_locations AS i
  JOIN locations AS l USING (location_id)
  GROUP BY ALL
) TO {{coverage}} (FORMAT parquet, COMPRESSION zstd);

-- What each ground provider offers in each block-and-cell unit, for the
-- address panel, with a provider-0 row holding the unit's homes.
COPY (
  SELECT
    block_geoid, h3, 0 AS provider_id, 0::SMALLINT AS tech,
    NULL::DOUBLE AS max_down, NULL::DOUBLE AS max_up, NULL::BOOLEAN AS low_latency,
    count(*)::INTEGER AS homes
  FROM locations
  GROUP BY ALL
  UNION ALL
  SELECT
    block_geoid, h3, provider_id, tech,
    max(down) AS max_down, max(up) AS max_up, bool_and(low_latency) AS low_latency,
    count(DISTINCT location_id)::INTEGER AS homes
  FROM offers
  WHERE slot IS NULL OR slot IN ({{terrestrial_slots}})
  GROUP BY ALL
) TO {{block_offers}} (FORMAT parquet, COMPRESSION zstd);

-- Satellite, which is reported nearly everywhere, kept statewide.
COPY (
  SELECT
    {{state}} AS state, provider_id, tech,
    max(down) AS max_down, max(up) AS max_up, bool_and(low_latency) AS low_latency,
    count(DISTINCT location_id)::INTEGER AS homes,
    (count(DISTINCT location_id) / (SELECT count(*) FROM locations))::DOUBLE AS share
  FROM offers
  WHERE slot IN ({{satellite_slots}})
  GROUP BY ALL
) TO {{satellite_offers}} (FORMAT parquet, COMPRESSION zstd);

-- Each brand a provider reports, by technology, for names and the report.
COPY (
  SELECT provider_id, brand_name, tech, count(DISTINCT location_id)::INTEGER AS homes
  FROM offers
  GROUP BY ALL
) TO {{brands}} (FORMAT parquet, COMPRESSION zstd);

-- Each provider's homes and the groups it offers, as a bit mask.
COPY (
  SELECT
    provider_id,
    count(DISTINCT location_id)::INTEGER AS homes,
    bit_or(CASE WHEN grp IS NULL THEN 0 ELSE 1 << grp END)::INTEGER AS group_mask
  FROM offers
  GROUP BY ALL
) TO {{isps}} (FORMAT parquet, COMPRESSION zstd);

-- Homes per mix per cell. A mix is keyed by a hash of its members; the
-- national build stops if two different mixes share one.
COPY (
  SELECT l.h3, hash(m.members) AS mix_key, count(*)::INTEGER AS homes
  FROM location_mixes AS m
  JOIN locations AS l USING (location_id)
  GROUP BY ALL
) TO {{cell_mixes}} (FORMAT parquet, COMPRESSION zstd);

-- Each mix's members, once.
COPY (
  SELECT DISTINCT hash(members) AS mix_key, members
  FROM location_mixes
) TO {{mixes}} (FORMAT parquet, COMPRESSION zstd);
