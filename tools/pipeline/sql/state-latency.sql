-- Offers by technology, and how many say they are not low latency. The map
-- treats only geostationary satellite as high latency; this checks it.
SELECT
  tech,
  count(*) AS offers,
  count(*) FILTER (WHERE NOT low_latency) AS high_latency
FROM offers
GROUP BY ALL
ORDER BY tech
