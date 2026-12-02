# ISP Map

A simple map of home internet across the US, built on the FCC's Broadband
Data Collection. Pick the service you want (fiber, at least 100/20, one
provider) and each hexagon shows the share of homes there that can get it.
Search an address to see what each provider reports for it.

`AGENTS.md` describes how the workspace is laid out and the rules it keeps.

## Setup

```bash
pnpm install
cp .env.example .env   # then add your Mapbox public token
createdb isp_map       # or `docker compose up -d`, with DATABASE_URL pointed at it
pnpm db:migrate
```

## Build and load the data

The pipeline fetches the FCC's availability zips from its [public data
API](https://broadbandmap.fcc.gov/developer), with the account `.env` names,
one state at a time, and writes the tables the API serves. Each FCC release
loads into a schema of its own, and goes live when it is activated:

```bash
pnpm pipeline releases                  # what the FCC has published
pnpm pipeline build --states RI,NC,SC   # the newest release, or --release 2025-12
pnpm pipeline report
pnpm pipeline load
pnpm pipeline activate --vintage 2026-06
```

`--states all` builds the whole country. Zips already on disk build with
`--zips ~/path/to/zips` instead, and are never deleted.

## Run it

```bash
pnpm dev   # the API on :4000, the site on :3000
```

## Deploying

The site runs on Vercel at [ispmapus.com](https://ispmapus.com), the API on
Render behind Cloudflare, and the database on Neon. Each commit on `main`
deploys once CI passes it; `AGENTS.md` says how.

## Data

Availability data comes from the FCC's [Broadband Data
Collection](https://broadbandmap.fcc.gov/). Providers report it; this project
is not endorsed or certified by the FCC.
