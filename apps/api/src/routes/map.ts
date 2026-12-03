import { gunzipSync } from "node:zlib";
import {
  areaQuery,
  filterQuery,
  tileParams,
  vintageParams,
} from "@isp-map/validation";
import { type Context, Hono } from "hono";
import { FOREVER } from "../answer.ts";
import type { AppEnv, Deps } from "../context.ts";
import { areaIsps } from "../handlers/area.ts";
import { isps, meta } from "../handlers/meta.ts";
import { prices } from "../handlers/prices.ts";
import { tile } from "../handlers/tile.ts";
import { validate } from "../middleware/validate.ts";
import { cacheControl, note, send } from "./send.ts";

/** A tile's bytes, gzipped for a browser that takes gzip (every browser does). */
function sendTile(c: Context<AppEnv>, gzipped: Uint8Array): Response {
  c.header("Content-Type", "application/vnd.mapbox-vector-tile");
  c.header("Cache-Control", cacheControl(FOREVER));
  c.header("Vary", "Accept-Encoding");
  if ((c.req.header("Accept-Encoding") ?? "").includes("gzip")) {
    c.header("Content-Encoding", "gzip");
    return c.body(gzipped as Uint8Array<ArrayBuffer>);
  }
  return c.body(gunzipSync(gzipped) as Uint8Array<ArrayBuffer>);
}

/** The map's routes: what is live, the ISPs and their prices, those in a view, and the tiles. */
export function mapRoutes(deps: Deps) {
  return new Hono<AppEnv>()
    .get("/v1/meta", async (c) => send(c, await meta(deps)))
    .get("/v1/prices", (c) => send(c, prices()))
    .get("/v1/:vintage/isps", validate("param", vintageParams), async (c) =>
      send(c, await isps(deps, c.req.valid("param").vintage)),
    )
    .get(
      "/v1/:vintage/area/isps",
      validate("param", vintageParams),
      validate("query", areaQuery),
      async (c) =>
        send(
          c,
          await areaIsps(
            deps,
            c.req.valid("param").vintage,
            c.req.valid("query"),
            c.req.raw.signal,
          ),
        ),
    )
    .get(
      "/v1/:vintage/tiles/:z/:x/:y",
      validate("param", tileParams),
      validate("query", filterQuery),
      async (c) => {
        const answer = await tile(
          deps,
          c.req.valid("param"),
          c.req.valid("query"),
          c.req.raw.signal,
        );
        if (!("kind" in answer)) return send(c, answer);
        note(c, answer.outcome, answer.timing);
        return sendTile(c, answer.gzipped);
      },
    );
}
