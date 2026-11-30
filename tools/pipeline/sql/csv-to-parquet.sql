-- One of the FCC's availability CSVs to typed Parquet. Keeps offers to homes
-- (R) and to homes and businesses alike (X); business-only offers (B) go.
-- Every column is read as text first, so codes keep their leading zeros
-- until they are cast. The dialect is spelled out rather than sniffed: a
-- file's first rows may have no quoted names ("Fusion Cloud Services, Inc."
-- comes later), and a sniffed dialect then splits them.
COPY (
  SELECT
    provider_id::INTEGER AS provider_id,
    trim(brand_name) AS brand_name,
    location_id::BIGINT AS location_id,
    technology::SMALLINT AS tech,
    max_advertised_download_speed::DOUBLE AS down,
    max_advertised_upload_speed::DOUBLE AS up,
    low_latency = '1' AS low_latency,
    block_geoid::BIGINT AS block_geoid,
    h3_string_to_h3(h3_res8_id)::BIGINT AS h3
  FROM read_csv(
    {{csv}},
    header = true,
    all_varchar = true,
    delim = ',',
    quote = '"',
    escape = '"'
  )
  WHERE business_residential_code IN ('R', 'X')
) TO {{parquet}} (FORMAT parquet, COMPRESSION zstd);
