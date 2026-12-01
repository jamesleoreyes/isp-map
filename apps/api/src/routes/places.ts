import {
  cellParams,
  filterQuery,
  lookupBody,
  satelliteParams,
  vintageParams,
} from "@isp-map/validation";
import { Hono } from "hono";
import type { AppEnv, Deps } from "../context.ts";
import { cell } from "../handlers/cell.ts";
import { lookup } from "../handlers/lookup.ts";
import { satellite } from "../handlers/satellite.ts";
import type { Limiter } from "../lib/rate-limit.ts";
import { limitBody, rateLimit } from "../middleware/limits.ts";
import { validate } from "../middleware/validate.ts";
import { send } from "./send.ts";

/** A lookup's body is two numbers and a state; nothing real comes near this. */
const LOOKUP_BODY_BYTES = 1_024;

/** The panels' routes: a cell of the map, its state's satellite offers, and a place someone searched for. */
export function placeRoutes(deps: Deps, lookups: Limiter) {
  return new Hono<AppEnv>()
    .get(
      "/v1/:vintage/cells/:h3",
      validate("param", cellParams),
      validate("query", filterQuery),
      async (c) =>
        send(c, await cell(deps, c.req.valid("param"), c.req.valid("query"))),
    )
    .get(
      "/v1/:vintage/satellite/:state",
      validate("param", satelliteParams),
      async (c) => send(c, await satellite(deps, c.req.valid("param"))),
    )
    .post(
      "/v1/:vintage/lookup",
      rateLimit(lookups),
      limitBody(LOOKUP_BODY_BYTES),
      validate("param", vintageParams),
      validate("json", lookupBody),
      async (c) =>
        send(
          c,
          await lookup(deps, c.req.valid("param").vintage, c.req.valid("json")),
        ),
    );
}
