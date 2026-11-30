# ISP Map

A simple map of home internet across the US, built on the FCC's Broadband
Data Collection. Pick the service you want (fiber, at least 100/20, one
provider) and each hexagon shows the share of homes there that can get it.
Search an address to see what each provider reports for it.

`AGENTS.md` describes how the workspace is laid out and the rules it keeps.

## Setup

```bash
pnpm install
cp .env.example .env
```

## Build the data

The pipeline reads the FCC's availability zips, one state at a time, and
writes the tables the API serves:

```bash
pnpm pipeline build --states RI,NC,SC --zips ~/path/to/zips
pnpm pipeline report
```

## Data

Availability data comes from the FCC's [Broadband Data
Collection](https://broadbandmap.fcc.gov/). Providers report it; this project
is not endorsed or certified by the FCC.
