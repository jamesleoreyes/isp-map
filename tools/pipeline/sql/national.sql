-- Adds the built states together, names the ISPs, rolls the cells up from
-- resolution 8 to 3, and writes the tables the API loads. An ISP's id is
-- the FCC's provider id, which stays the same from one release to the next;
-- 0 stands for every provider together.

CREATE OR REPLACE TABLE brands AS
SELECT provider_id, brand_name, tech, sum(homes)::BIGINT AS homes
FROM read_parquet({{brands_glob}})
GROUP BY ALL;

-- Each ISP, named for the brand it reports for the most homes. The load
-- tidies the name and writes the slug (packages/core, providers.ts).
CREATE OR REPLACE TABLE isps AS
WITH merged AS (
  SELECT provider_id, sum(homes)::BIGINT AS homes, bit_or(group_mask)::INTEGER AS group_mask
  FROM read_parquet({{isps_glob}})
  GROUP BY ALL
),
names AS (
  SELECT provider_id, arg_max(brand_name, homes) AS reported_name
  FROM (SELECT provider_id, brand_name, sum(homes) AS homes FROM brands GROUP BY ALL)
  GROUP BY ALL
)
SELECT
  m.provider_id AS isp_id,
  n.reported_name,
  m.homes,
  m.group_mask,
  (m.group_mask & {{terrestrial_group_mask}}) = 0 AS is_satellite
FROM merged AS m
JOIN names AS n USING (provider_id);

-- The brand an ISP reports for each technology, which the address panel
-- shows: one provider can be "CenturyLink" for DSL and "Quantum Fiber" for fiber.
CREATE OR REPLACE TABLE isp_brands AS
SELECT provider_id AS isp_id, tech, arg_max(brand_name, homes) AS reported_name, sum(homes)::BIGINT AS homes
FROM brands
GROUP BY ALL;

CREATE OR REPLACE TABLE cells_8 AS
SELECT h3, sum(homes)::INTEGER AS homes
FROM read_parquet({{cells_glob}})
GROUP BY ALL;

CREATE OR REPLACE TABLE coverage_8 AS
SELECT h3, provider_id AS isp_id, profile, sum(homes)::INTEGER AS homes
FROM read_parquet({{coverage_glob}})
GROUP BY ALL;

-- Every resolution from 8 up to 3. A cell's homes are its children's, so
-- the counts stay exact all the way up.
CREATE OR REPLACE TABLE cells AS
SELECT h3, homes FROM cells_8
{{cells_rollups}};

CREATE OR REPLACE TABLE coverage AS
SELECT h3, isp_id, profile, homes FROM coverage_8
{{coverage_rollups}};

CREATE OR REPLACE TABLE block_offers AS
SELECT block_geoid, h3, provider_id AS isp_id, tech, max_down, max_up, low_latency, homes
FROM read_parquet({{block_offers_glob}});

CREATE OR REPLACE TABLE satellite_offers AS
SELECT state, provider_id AS isp_id, tech, max_down, max_up, low_latency, homes, share
FROM read_parquet({{satellite_offers_glob}});

COPY (SELECT * FROM cells ORDER BY h3) TO {{out_cells}} (FORMAT parquet, COMPRESSION zstd);
COPY (SELECT * FROM coverage ORDER BY h3, isp_id, profile) TO {{out_coverage}} (FORMAT parquet, COMPRESSION zstd);
COPY (SELECT * FROM block_offers ORDER BY block_geoid, h3, isp_id, tech) TO {{out_block_offers}} (FORMAT parquet, COMPRESSION zstd);
COPY (SELECT * FROM satellite_offers ORDER BY state, isp_id, tech) TO {{out_satellite_offers}} (FORMAT parquet, COMPRESSION zstd);
COPY (SELECT * FROM isps ORDER BY isp_id) TO {{out_isps}} (FORMAT parquet, COMPRESSION zstd);
COPY (SELECT * FROM isp_brands ORDER BY isp_id, tech) TO {{out_isp_brands}} (FORMAT parquet, COMPRESSION zstd);
