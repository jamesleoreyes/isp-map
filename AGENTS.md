# ISP Map

A pnpm and Turborepo workspace for a map of home internet across the US. For
each place on the map it answers one question: what share of homes there can
get the service you filtered for. For an address, it lists what each provider
reports there. The data is the FCC's Broadband Data Collection (BDC).

## Where things live

- `apps/web`: the site (Next.js 16): the map, its filters, its legend, the
  panels for an address and a hexagon, the comparison that lines places up
  a row to each provider, and `/about`. Read
  `apps/web/node_modules/next/dist/docs/` before changing it: this Next.js
  is newer than your training data. Mapbox draws only in the browser, so
  the map loads through `next/dynamic` with `ssr: false`. The filters, the
  map's view and what its colors stand for live in the page's address
  (nuqs), inside a Suspense boundary. Below Tailwind's `lg`, the filters
  open in a modal drawer and what's picked in a sheet that leaves the map
  usable. From `lg` up, what's picked opens in a sidebar beside the map,
  as wide as what it holds (`_lib/side-width.ts`). It slides in over the
  map, and the map then narrows to make room, keeping what's on it where
  it was (`_lib/dock.ts`), however wide the sidebar grows: the map keeps
  40rem. Dark mode is the visitor's choice of light, dark or the
  system's, kept in their browser and set before the first paint, and the
  basemap follows it. The basemap is Mapbox's light or dark style,
  restyled as it loads (`_lib/basemap.ts`). A change of scheme recolors it
  in place with the other style's colors (`_lib/basemap-scheme.ts`), so
  the map changes in the same frame as the page. The cells sit under its
  water, roads, borders and names, which are drawn to read on any of their
  colors, and highways carry their numbers. The hexagon under the pointer
  is kept outside React's state (`_lib/hover-store.ts`), so a hover draws
  only the legend's line again. It and the arrival flash are each drawn
  from a source of one hexagon (`_lib/cell-marks.ts`), not from state on
  every cell, which Mapbox would carry into every cell's vertices.
  Providers' logos are in `public/providers`, each from the provider's own
  site, as `SOURCES.md` there says. `_lib/provider-marks.ts` lists them by
  provider id. A provider with none is marked with its initials, on one of
  eight tints picked by its id. The site's own mark is drawn in
  `brand/`, and its icons are
  made from it. Search engines are let in on the production deploy alone
  (`_lib/site.ts`, by `VERCEL_ENV`); previews and dev ask them to stay out.
  The site installs as an app. Its service worker, `public/sw.js`, is
  plain JavaScript with no build step, registered by production builds
  alone, and `/offline` is what it shows when a page can't load. Bump
  `VERSION` in `sw.js` when `/offline` or what the worker keeps changes.
  The map page preloads the active release. A clicked hexagon can show
  matching tile counts while its provider list loads. A mouse resting
  over the map for 250 ms can start one cell request, shared with a click.
  Vercel Web Analytics counts visits and, in production, how many of these
  requests start and how many a selection uses. Review the delay if clicks
  use fewer than half of starts over a representative period. With
  `NEXT_PUBLIC_SENTRY_DSN` set, errors nothing caught go to Better Stack:
  `src/instrumentation-client.ts` keeps the first before the page
  hydrates, and Sentry's SDK loads once the page is idle
  (`_lib/error-reports.ts`) to send them and the rest.
- `apps/api`: the API (Hono on Node). Each route is declared in
  `src/routes` and does its work in a handler in `src/handlers`. Tiles are
  made on request (`src/lib/tile-geometry.ts`, `src/lib/mvt.ts`), gzipped,
  and kept in memory by their address; the ISPs in a view sum the same
  cells, and are kept the same way. Through zoom 5, tiles for two or more
  providers share a calculation from the active vintage's provider snapshot
  (`src/lib/provider-snapshot/`) when it is ready. Requests for one tile or
  view at once share its build, six builds run at a time, and a build whose callers
  have all gone is never started (`src/lib/builds.ts`). A request that
  finds the queue full, or waits 15 seconds, is answered 503 `BUSY` with
  `Retry-After`, which nothing keeps. A lookup places its point in a 2020
  census block through the Census Bureau's geocoder (`src/lib/census.ts`)
  and answers for the finest unit with homes there. With `SENTRY_DSN` set,
  an error answered 500 goes to Better Stack (`src/lib/reporter.ts`) with
  its stack, its route's pattern and the request's id, and nothing else of
  the request; any URL's query and any number precise enough to be a point
  are cut from its message.
- `packages/core`: what the data means, for every other part. The FCC's
  technology codes and the groups they fall into, the speed tiers, the
  profile code and the SQL written from it, the filter and its address
  codec, ISP names, providers' labeled prices, the zoom table, and speed
  wording. No dependencies.
- `packages/validation`: the schemas, in Zod Mini, of every request the API
  takes and every answer and error it gives (`API_ERRORS`).
- `packages/db`: public vintage and provider snapshot tables (Drizzle, with
  migrations in `drizzle/`), the template each vintage's own schema is made
  from, and the repositories every query goes through. Tests run on PGlite.
- `packages/ui`: `theme.css` (the palette in light and dark, the map's ramp
  and its colors for each download tier, the shadows that draw edges, and
  COSS's tokens), `marks.css` (the tints under providers' initials) and
  COSS UI's components, copied in with the shadcn CLI as its `README.md`
  says.
- `packages/tsconfig`: compiler settings for the packages.
- `tools/pipeline`: the command line that fetches the FCC's files from its
  public data API, turns them into the tables the API reads, with DuckDB,
  and loads them. Its SQL is in `tools/pipeline/sql`, its data (the FCC's
  zips and every build) in `tools/pipeline/data`, which git leaves out.
- `tooling`: the deploy workflow's gates (`deployment.mjs`), which
  `.github/workflows/deploy.yml` runs and
  `node --test "tooling/*.test.mjs"` tests.

## How the data works

- **A row of the FCC's files is one provider's offer at one location**, for
  one technology: its fastest advertised download and upload, whether it is
  low latency, and the location's census block and H3 cell. The FCC does not
  publish where a location is, so the finest places we know are the H3
  resolution-8 hexagon and the 2020 census block. Speeds are whole Mbps, and
  nothing between 0 and 10 appears: 0/0 is service slower than 10/1, which
  counts as tier 1 (any speed) like any other offer, and the panels say so.
- **A location becomes a profile.** It has eight slots: the six groups
  (fiber, cable, DSL, fixed wireless, low-orbit satellite, geostationary
  satellite), then DSL and fixed wireless again for offers reported as high
  latency, which some providers report for everything they sell. Each slot
  holds the best download tier and the best upload tier its offers reach, 3
  bits each, 48 bits in all. Each cell keeps how many homes have each
  profile, for all providers together and for each ground ISP alone, so a
  filter's share of homes is an exact sum with no double counting.
- **A filter can name several ISPs**, and a home counts once if any of them
  meets it. Each cell also keeps how many homes have each mix: the ground
  ISPs that reach them, each with its own profile (`cell_mixes` and
  `mixes`). A filter that names two or more ISPs sums those, so a home they
  share is never counted twice. Coloring by best speed needs no mixes: it
  is the best any of them reaches.
- **The profile's layout is written in three places**: `packages/core`
  (`profile.ts`, `tiers.ts`, `tech.ts`), the pipeline's SQL, and the
  database's `bb_match`. The pipeline's SQL fragments are generated from
  `core` (`tools/pipeline/src/fragments.ts`), and parity tests hold the rest
  together. Change them together, and never reorder `SLOTS` or `GROUPS`: a
  slot's place is its bits.
- **An ISP is an FCC provider id**, which stays the same from one release to
  the next (0 stands for every provider together). Its name is the brand it
  reports for the most homes, tidied, unless `PROVIDER_NAMES` in
  `packages/core/src/providers.ts` gives a better one. Its slug is made from
  its name by the first load that has it, and every later load keeps it
  (`tools/pipeline/src/names.ts`), so a link that names an ISP still works
  when its name changes. An offer shows the brand its provider reports for
  that technology.
- **Prices are curated, not the FCC's.** `packages/core/src/prices` keeps
  the larger providers' plans as their FCC broadband labels state them,
  each with the label's address and the day it was read. The API serves
  them at `/v1/prices`, so they change with its deploys and need no new
  vintage. A price never colors the map, since a label isn't tied to a
  place; the price limit only sorts the providers in the panels and the
  picker.
- **A vintage never changes once loaded.** Each FCC release loads into its
  own schema (`bdc_2025_12`), and `public.vintages` says which one is live.
  Switching is one update, and so is going back. Answers carry the vintage in
  their address, so they can be cached for good.
- **The FCC's files are data, never code.** The pipeline downloads and
  unzips them into `tools/pipeline/data`, and nothing there is ever run.
  It builds one state at a time and deletes as it goes, so the whole country
  fits on a laptop's disk.

## Rules

- **Next.js is a frontend only.** No server actions and no route handlers:
  the browser calls the API, at `NEXT_PUBLIC_API_URL`.
- **Only the site's pages call the API, through Cloudflare.** Cloudflare
  adds `X-Origin-Auth` to each request it passes to Render, and with
  `ORIGIN_SECRET` set the API refuses any request without it but
  `/healthz`, with 403 `FORBIDDEN`, so nothing reaches Render around
  Cloudflare's cache and limits. A WAF rule blocks a request under `/v1/`
  whose `Origin` is neither the site nor one of its Vercel previews. A
  script can send any `Origin`, so this keeps out other sites' pages, not
  everyone; the allowances below bound what anyone costs.
- **A GET answers every page alike; a lookup answers ours.** Cloudflare
  keeps the API's GET answers for as long as their `Cache-Control` says
  (an answer addressed by its vintage for good, others briefly, an error
  never), and it ignores `Vary: Origin`. So every GET answer is the same
  for every page and says `Access-Control-Allow-Origin: *`. A lookup is a
  `POST`, which no cache keeps, and it answers only the sites
  `WEB_ORIGINS` names; a `*` there stands for this project's Vercel
  previews.
- **Every caller has allowances.** Per address (Cloudflare's
  `CF-Connecting-IP`), a minute: 900 tiles, 20 lookups and 300 other
  reads, each counted apart (`ALLOWANCES` in `apps/api/src/app.ts`). Past
  one, the API answers 429 `RATE_LIMITED` with `Retry-After`. Only
  Cloudflare's misses reach the API, so these bound what a caller costs
  the database. Cloudflare's own rule blocks an address that sends 600
  requests in 10 seconds, cached or not. `/healthz` has no limit.
- **Every answer takes one of three shapes.** A success is the data itself,
  or `{ data, meta }` when it says more about the data. An error is
  `{ status: "error", code, error, message, details? }`: the HTTP status
  again, a name in capitals from `API_ERRORS` in `packages/validation`, a
  sentence, and anything more, and it says `Cache-Control: no-store`, so
  no cache keeps it. A success with nothing to say answers 204 with no
  body.
- **The API only adds to its answers.** The site and the API deploy
  separately, so a field is never renamed or removed, and the site reads
  every answer through its schema instead of trusting its shape.
- **A request is checked where its route is declared.** Each route runs
  `validate` with its schemas from `packages/validation`, so its handler is
  given input that is already valid. A handler is a plain function that
  knows nothing of Hono.
- **Only the API and the pipeline's load touch the database, through
  `packages/db`.** Every query is a repository there. Change `public`'s
  tables in `packages/db/src/schema`, run
  `pnpm db:generate --name <what-changed>`, and commit the SQL. Never edit a
  migration that has been applied. A vintage's tables come from the template
  in `packages/db/src/vintage/tables.ts`, not from migrations. Providers'
  names are their own text, so they go in as parameters. A query of many
  cells joins them as rows (`idRows` in `packages/db/src/rows.ts`), each one
  lookup in the table's key: given `h3 = ANY(array)` with a long list,
  Postgres reads the whole table instead.
- **An address never leaves the browser.** What someone types goes to Mapbox
  only, as do the point of a house number clicked at street zoom, which
  Mapbox names the address of, and a clicked hexagon's middle, which it
  names the neighborhood, postcode, town and state of, for the hexagon's
  title and its satellite offers. Mapbox's results are never
  stored: the places picked in a visit, which the empty search box lists,
  and those set aside to compare stay in the page's memory and go when it
  closes. What someone typed for a place they picked is their own words,
  kept in their browser alone for the empty box to offer again, until they
  forget it there; picking it asks Mapbox afresh. The API is sent
  coordinates, in a `POST`'s body, never in an address, because addresses end up in
  hosts' logs and browser history. The API passes the point on to the
  Census geocoder and keeps nothing. Logs hold neither coordinates nor
  addresses, and the site's own address holds the view and the filters,
  never what was searched. The view it keeps is coarse, to about a
  kilometer and no closer than zoom 12, and is written only after moves
  made by hand, so the site's own flight to a searched place never lands
  there. Where the visitor is, found only when they ask the map to find
  them, moves the map and marks it. The point itself is never sent, kept,
  or written to the site's address; the view it lands on asks for its
  tiles and providers by its snapped box, as any view does. The service
  worker keeps only the site's own files: the build's, named by their
  content, the icons, the manifest and `/offline`. It never answers or
  keeps a request to another site, Mapbox's or the API's, nor anything but
  a GET, and never keeps a page, so no view, filter or search lands in its
  caches. Vercel Web Analytics is told a page's path alone: its script
  sends the whole address unless told otherwise, so `_lib/visits.ts` cuts
  the query and hash from each event before it leaves the browser. An
  error report holds the error and where in the site's code it happened,
  and nothing of the visitor: no breadcrumbs, which would hold Mapbox's
  searches, and no headers. It asks Better Stack to keep no IP address.
  `_lib/error-scrub.ts` cuts the query from every address in it, names
  the page by its path, and cuts any number precise enough to be a point.
- **`/healthz` never touches the database.** Render asks it every few
  seconds, and a query that often would keep Neon awake all month.
- **Say where the data comes from.** The site credits the FCC, Mapbox and
  OpenStreetMap, says the data is what providers report, and carries the
  FCC's "not endorsed or certified by the FCC" notice.
- **Files and functions stay small.** Biome holds the code we write to 300
  lines a file, 50 a function and a cognitive complexity of 15 (tests get
  1,000 lines per file and no function limits). Split rather than raise a
  limit. COSS's components, copied into `packages/ui`, are let off.
- **Every primitive is COSS UI's**, added with the shadcn CLI into
  `packages/ui`. Never depend on the `@coss/ui` npm package: it is AGPL.
- **Tailwind reads classes from the source.** Keep each class in a plain
  string: one glued to an interpolation is missed, and its style disappears
  without an error.
- **Packages export TypeScript source.** `exports` points at `src/index.ts`
  and nothing is built between packages. Spell out the file extension in
  relative imports (`./tiers.ts`), so Node can run the files as they are.
- **Every variable a build reads is listed in `turbo.json`.** Turbo hides
  unlisted variables from a task and reuses cached builds.
- **A package's checks rerun when one it imports changes.** `typecheck` and
  `test` depend on `turbo.json`'s `transit` task, which ties each package's
  cache to the packages it imports. Without it, Turbo replays a cached pass.
- **Commits** are Conventional Commits: `type(scope): Capitalized sentence`,
  then bullet points. No co-author lines. A hook runs `pnpm lint` and
  `pnpm typecheck` before each commit. Fix what it reports instead of
  skipping it.

## Deploying

- **Production follows `main`.** `.github/workflows/deploy.yml` waits for
  CI to pass the commit, migrates `public` in Neon, deploys the API on
  Render with its deploy hook and waits until `/healthz` names the commit,
  then deploys the site with the Vercel CLI. Neither platform deploys
  `main` by itself: Render's auto-deploy is off, and `apps/web/vercel.json`
  turns Vercel's off. Run the workflow by hand to deploy one commit of
  `main`, or one service, again: to retry, or to go back.
- **Pull requests get Vercel previews**, which call the production API.
- **Neon is production's database alone.** Development runs on a local
  Postgres, the whole country loaded into it. A vintage reaches Neon by
  running the pipeline's `load` and `activate` against it.
- **Each setting lives with what reads it.** Render keeps the API's
  (`DATABASE_URL`, `WEB_ORIGINS`, `ORIGIN_SECRET`, `SENTRY_DSN`), Vercel the
  site's (`NEXT_PUBLIC_*`), and the GitHub environment `production` the
  deploy's: the secrets `DATABASE_URL_UNPOOLED`, `RENDER_API_KEY`,
  `RENDER_DEPLOY_HOOK_URL` and `VERCEL_TOKEN`, and the variables `API_URL`,
  `WEB_URL`, `RENDER_SERVICE_ID`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`.
- **Cloudflare holds the domain.** `ispmapus.com` and `www` point at Vercel
  unproxied, and Vercel sends `www` to the bare domain. `api` is proxied to
  Render, and a cache rule keeps its GET answers under `/v1/` for as long
  as each one says. On `api`, a transform rule adds `X-Origin-Auth` with
  the secret Render knows as `ORIGIN_SECRET`, a WAF rule lets only the
  site's pages call `/v1/`, and a rate limiting rule blocks an address for
  10 seconds once it sends 600 requests in 10. Smart Tiered Cache sends
  each data center's misses through one near Render, so Render is asked
  once for an answer, not once per data center.

## Commands

Run these from the root.

| Command                                           | What it does                                   |
| ------------------------------------------------- | ---------------------------------------------- |
| `pnpm lint`                                       | Biome lint and format check, the whole repo    |
| `pnpm format`                                     | Format every file with Biome                   |
| `pnpm typecheck`                                  | Type-check every package                       |
| `pnpm test`                                       | Run every package's tests                      |
| `pnpm dev`                                        | Start the API (4000) and the site (3000)       |
| `pnpm db:migrate`                                 | Bring `public` in `.env`'s database up to date |
| `pnpm pipeline releases`                          | List the FCC's releases, the newest first      |
| `pnpm pipeline build --states RI,NC`              | Fetch states from the FCC and build them       |
| `pnpm pipeline build --states RI,NC --zips <dir>` | Build states from zips already on disk         |
| `pnpm pipeline report`                            | Print a build's sizes and checks               |
| `pnpm pipeline load`                              | Load a build into its vintage's schema         |
| `pnpm pipeline snapshot --name us-2026-06`        | Backfill provider data from the matching build |
| `pnpm pipeline activate --vintage 2025-06`        | Make a loaded vintage the live one             |
| `node --test "tooling/*.test.mjs"`                | Test the deploy workflow's gates               |

For one package, add a filter: `pnpm --filter @isp-map/core test`.
