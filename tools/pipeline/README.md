# Pipeline

Turns the FCC's availability zips into the tables the API loads, with
DuckDB. One state at a time: fetch its zips from the FCC, unzip one file,
keep its residential offers as Parquet, delete the CSV, build the state's
partials, delete its scratch files and zips. Then every state built so far
is added together and rolled up from H3 resolution 8 to 3.

```bash
pnpm pipeline releases                                        # the FCC's releases, the newest first
pnpm pipeline build --states all --release 2026-06            # fetches each state just before it's built
pnpm pipeline download --states RI --release 2026-06          # fetch only, into data/downloads/<release>
pnpm pipeline build --states RI,NC,SC --zips ~/path/to/zips   # zips there are never deleted
pnpm pipeline report                                          # sizes, checks, the largest ISPs
```

The FCC's API takes the account in `.env` (`FCC_USERNAME`, and
`FCC_HASH_VALUE` from "Manage API Access") and about ten requests a minute,
so the pipeline spaces its requests and retries the ones the FCC turns away.
A build reads one release only: each zip's name says which, and a state
whose zips are from another release than the build's other states, or from
two, stops it before that state is built. Give each release a build of its
own with `--name`. Of a technology's zips, it reads the newest revision
alone, so a file the FCC has since corrected is never counted beside its
correction.

Everything it writes goes under `data/` (or `PIPELINE_DATA_DIR`), which git
leaves out: `data/builds/<name>/states/<USPS>/` holds a state's partials and
`stats.json`, and `data/builds/<name>/national/` the tables to load.

## Provider tiles

`pnpm pipeline load` publishes an exact provider snapshot for H3 resolutions
3 and 4 before marking the vintage loaded. To backfill an existing release,
apply the public database migration and point the pipeline at the matching
saved build and target database. For the national June 2026 build, run
`pnpm pipeline snapshot --name us-2026-06`. The command checks the FCC file
fingerprint and publishes the manifest and compressed chunks in one
transaction. Repeating it with the same contents is safe.

The API loads the active snapshot in the background at startup and whenever
it observes a new active vintage. A `provider_snapshot_ready` log records the
vintage, compressed bytes and load time. On a tile cache miss, a national
multi-provider calculation serves all tiles at that resolution with the same
filter. Request logs record `snapshotMs`, `snapshotWaitMs` and any
`snapshotFallback`. Older vintages and unavailable snapshots use the existing
SQL query. A tile can wait up to two seconds for a cold snapshot. After a
failed or missing publication, the next eligible request or active-vintage
refresh can retry after one minute.

To verify a rollout, select two providers on the live US map and inspect a
new tile request. The origin logs `dbMs: 0` and `snapshotMs` for a snapshot
build. A tile already in the API or edge cache needs no calculation. The
previous API release can still serve the vintage using its SQL queries.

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
- **Sizes, measured in the first national load** (June 2026, 117M
  locations): 5.0M cells, 50M coverage rows, 65M block-offer rows, 64M cell
  mixes and 14.6M mixes, 18.2 GB per vintage in Postgres with its indexes.
  The build it loads from is 1.5 GB.
- **Each location's census block and cell agree across its offers**: no
  location had two.
