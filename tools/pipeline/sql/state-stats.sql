-- What a state's build measured, as one row, for the report.
WITH
inexact AS (
  -- Locations where, in some slot, no one offer reaches both the best
  -- download tier and the best upload tier (1000/35 and 300/300 read as 1000/300).
  SELECT count(DISTINCT location_id) AS n
  FROM (
    SELECT location_id, slot
    FROM offers
    WHERE slot IS NOT NULL
    GROUP BY ALL
    HAVING max(down_tier * 8 + up_tier) % 8 <> max(up_tier)
  )
),
exact_100_20 AS (
  SELECT location_id, bool_or(down_tier >= 3 AND up_tier >= 3) AS ok
  FROM offers
  WHERE slot IN ({{terrestrial_slots}})
  GROUP BY ALL
),
exact_1000_100 AS (
  SELECT location_id, bool_or(down_tier >= 5 AND up_tier >= 4) AS ok
  FROM offers
  WHERE slot IN ({{terrestrial_slots}})
  GROUP BY ALL
),
split AS (
  SELECT count(*) AS n
  FROM (
    SELECT location_id
    FROM offers
    GROUP BY ALL
    HAVING count(DISTINCT h3) > 1 OR count(DISTINCT block_geoid) > 1
  )
)
SELECT
  (SELECT count(*) FROM offers) AS offer_rows,
  (SELECT count(*) FROM locations) AS locations,
  (SELECT count(DISTINCT h3) FROM locations) AS cells,
  (SELECT count(DISTINCT block_geoid) FROM locations) AS blocks,
  (SELECT count(*) FROM (SELECT DISTINCT block_geoid, h3 FROM locations)) AS units,
  (SELECT count(DISTINCT profile) FROM locations) AS profiles,
  (SELECT count(*) FROM isp_locations) AS isp_location_rows,
  (SELECT count(DISTINCT provider_id) FROM offers) AS isps,
  (SELECT n FROM split) AS split_locations,
  (SELECT n FROM inexact) AS inexact_locations,
  -- High-latency offers in slots that have no high-latency twin (fiber,
  -- cable, low orbit): the profile counts them as low latency.
  (SELECT count(*) FROM offers WHERE NOT low_latency AND slot IN ({{untwinned_slots}})) AS untwinned_high_latency,
  (SELECT count(*) FROM locations WHERE bb_match(profile, {{terrestrial_mask}}, 3, 3)) AS homes_100_20,
  (SELECT count(*) FROM locations AS l JOIN exact_100_20 AS e USING (location_id)
    WHERE bb_match(l.profile, {{terrestrial_mask}}, 3, 3) AND NOT e.ok) AS overcount_100_20,
  (SELECT count(*) FROM locations WHERE bb_match(profile, {{terrestrial_mask}}, 5, 4)) AS homes_1000_100,
  (SELECT count(*) FROM locations AS l JOIN exact_1000_100 AS e USING (location_id)
    WHERE bb_match(l.profile, {{terrestrial_mask}}, 5, 4) AND NOT e.ok) AS overcount_1000_100,
  (SELECT count(*) FROM locations WHERE bb_match(profile, 1, 1, 0)) AS homes_fiber
