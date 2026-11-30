import {
  DEFAULT_FILTER,
  type Filter,
  TECH_CHOICES,
  type TechChoice,
} from "./filter.ts";
import {
  DOWN_THRESHOLDS,
  downTier,
  MAX_DOWN_TIER,
  MAX_UP_TIER,
  tierFloor,
  UP_THRESHOLDS,
  upTier,
} from "./tiers.ts";

/**
 * How a filter is written in an address: the site's own (with nuqs) and the
 * API's tile addresses. Speeds are written in Mbps so the address reads
 * plainly: `?tech=fiber,cable&down=1000&up=100&ll=1&isp=spectrum`.
 */
const TECH_CODES: Record<TechChoice, string> = {
  fiber: "fiber",
  cable: "cable",
  fixedWireless: "fw",
  dsl: "dsl",
  satellite: "sat",
};

const CHOICE_OF_CODE = new Map(
  TECH_CHOICES.map((choice) => [TECH_CODES[choice], choice] as const),
);

/** A slug is lower-case letters, digits and single hyphens. */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type Read = (key: string) => string | null | undefined;

function speedParam(thresholds: readonly number[], tier: number): string {
  return tier <= 1 ? "any" : String(tierFloor(thresholds, tier));
}

function readSpeed(
  value: string | null | undefined,
  toTier: (mbps: number) => number,
  anyTier: number,
  maxTier: number,
  fallback: number,
): number {
  if (value === null || value === undefined || value === "") return fallback;
  if (value === "any") return anyTier;
  const mbps = Number(value);
  if (!Number.isFinite(mbps) || mbps < 0) return fallback;
  return Math.min(toTier(mbps), maxTier);
}

function readTech(value: string | null | undefined): TechChoice[] {
  if (value === null || value === undefined || value === "") {
    return [...DEFAULT_FILTER.tech];
  }
  const picked = new Set(
    value
      .split(",")
      .map((code) => CHOICE_OF_CODE.get(code.trim()))
      .filter((choice): choice is TechChoice => choice !== undefined),
  );
  if (picked.size === 0) return [...DEFAULT_FILTER.tech];
  return TECH_CHOICES.filter((choice) => picked.has(choice));
}

/** Reads a filter from an address, leniently: anything unreadable takes its default. */
export function filterFromParams(read: Read): Filter {
  const isp = read("isp");
  return {
    tech: readTech(read("tech")),
    down: readSpeed(
      read("down"),
      downTier,
      1,
      MAX_DOWN_TIER,
      DEFAULT_FILTER.down,
    ),
    up: readSpeed(read("up"), upTier, 0, MAX_UP_TIER, DEFAULT_FILTER.up),
    lowLatency: read("ll") === "1",
    isp: isp && SLUG.test(isp) ? isp : null,
  };
}

/** Every field, in a fixed order, so equal filters make equal addresses (and cache hits). */
export function filterParams(filter: Filter): [key: string, value: string][] {
  const tech = TECH_CHOICES.filter((choice) => filter.tech.includes(choice));
  return [
    ["tech", tech.map((choice) => TECH_CODES[choice]).join(",")],
    ["down", speedParam(DOWN_THRESHOLDS, filter.down)],
    ["up", filter.up <= 0 ? "any" : speedParam(UP_THRESHOLDS, filter.up)],
    ["ll", filter.lowLatency ? "1" : "0"],
    ["isp", filter.isp ?? ""],
  ];
}

/** Only the fields that differ from the default, for the site's own address. */
export function changedFilterParams(
  filter: Filter,
): [key: string, value: string][] {
  const defaults = new Map(filterParams({ ...DEFAULT_FILTER }));
  return filterParams(filter).filter(
    ([key, value]) => defaults.get(key) !== value,
  );
}

/** The canonical query string for a filter, as tile addresses use it. */
export function filterQuery(filter: Filter): string {
  return new URLSearchParams(filterParams(filter)).toString();
}
