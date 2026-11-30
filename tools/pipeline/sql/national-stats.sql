-- Rows per resolution in the two big tables, for the report: coverage for
-- every provider together (isp 0) and per ISP, and how many (cell, ISP)
-- pairs those rows fall into.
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
)
SELECT c.res, c.cells, c.homes, v.all_rows, v.isp_rows, v.cell_isp_pairs, v.profiles
FROM cells_by_res AS c
JOIN coverage_by_res AS v USING (res)
ORDER BY c.res
