import { PRICES } from "@isp-map/core";
import type { Answer } from "../answer.ts";

/** Prices change with the API's deploys, so an answer is kept for an hour. */
const AN_HOUR = 3600;

/**
 * Every provider's plans as its broadband labels state them. They belong
 * to no vintage: each is dated by the day its labels were read.
 */
export function prices(): Answer {
  return { code: 200, body: PRICES, maxAge: AN_HOUR };
}
