# Pipeline

Turns the FCC's availability zips into the tables the API loads, with
DuckDB. One state at a time: unzip one file, keep its residential offers as
Parquet, delete the CSV, build the state's partials, delete its scratch
files. Then every state built so far is added together and rolled up from
H3 resolution 8 to 3.

```bash
pnpm pipeline build --states RI,NC,SC --zips ~/path/to/zips   # zips there are never deleted
pnpm pipeline report                                          # sizes, checks, the largest ISPs
```

Everything it writes goes under `data/` (or `PIPELINE_DATA_DIR`), which git
leaves out: `data/builds/<name>/states/<USPS>/` holds a state's partials and
`stats.json`, and `data/builds/<name>/national/` the tables to load.

## What the first build measured

RI, NC and SC from the June 2025 release (6.9M locations, 43M residential
offers), built in 25 seconds on a laptop:

- **Profiles are exact enough.** Folding a slot's offers into its best
  download and best upload tiers reads two offers as one that doesn't exist
  for 0.02–0.14% of locations, and changes whether a home counts at 100/20
  for none of them (0.07% at 1 Gig/100 in NC).
- **Latency isn't only geostationary.** 73% of unlicensed fixed wireless
  offers and 1.8% of DSL offers say they are not low latency (one provider,
  Skyrunner, reports all of its own that way), so DSL and fixed wireless
  have high-latency slots. No fiber, cable or low-orbit offer did.
- **Sizes, scaled to ~116M locations:** about 4.5M cells, 54M coverage rows
  and 57M block-offer rows; roughly 12–13 GB per vintage in Postgres, to be
  measured for real in the first load.
- **Each location's census block and cell agree across its offers**: no
  location had two.
