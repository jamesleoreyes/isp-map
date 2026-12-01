-- Rows per resolution in the big tables, for the report: coverage for
-- every provider together (isp 0) and per ISP, how many (cell, ISP) pairs
-- those rows fall into, and how many mixes a cell holds.
WITH
cells_by_res AS (
  SELECT h3_get_resolution(h3) AS res, count(*) AS cells, sum(homes) AS homes
  FROM cells
  GROUP BY ALL
),
coverage_by_res AS (
  SELECT
    h3_get_resolution(h3) AS res,
    count(*) FILTER (WHERE isp_id = 0) AS all_rows,
    count(*) FILTER (WHERE isp_id <> 0) AS isp_rows,
    count(DISTINCT (h3, isp_id)) AS cell_isp_pairs,
    count(DISTINCT profile) FILTER (WHERE isp_id = 0) AS profiles
  FROM coverage
  GROUP BY ALL
),
mixes_per_cell AS (
  SELECT h3_get_resolution(h3) AS res, h3, count(*) AS mixes
  FROM cell_mixes
  GROUP BY ALL
),
mixes_by_res AS (
  SELECT
    res,
    sum(mixes) AS mix_rows,
    round(avg(mixes), 1) AS mixes_avg,
    quantile_disc(mixes, 0.95) AS mixes_p95,
    max(mixes) AS mixes_max
  FROM mixes_per_cell
  GROUP BY ALL
)
SELECT
  c.res, c.cells, c.homes, v.all_rows, v.isp_rows, v.cell_isp_pairs, v.profiles,
  m.mix_rows, m.mixes_avg, m.mixes_p95, m.mixes_max
FROM cells_by_res AS c
JOIN coverage_by_res AS v USING (res)
LEFT JOIN mixes_by_res AS m USING (res)
ORDER BY c.res
