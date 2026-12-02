import {
  DEFAULT_FILTER,
  DOWN_THRESHOLDS,
  type Filter,
  TECH_CHOICE_LABELS,
  TECH_CHOICES,
  tierLabel,
  UP_THRESHOLDS,
} from "@isp-map/core";

/** "100/20+", "1 Gig+", or "any speed". */
export function speedPhrase(filter: Filter): string {
  if (filter.down <= 1 && filter.up <= 1) return "any speed";
  const down =
    filter.down <= 1 ? "any" : tierLabel(DOWN_THRESHOLDS, filter.down);
  if (filter.up <= 1) return `${down}+`;
  return `${down}/${tierLabel(UP_THRESHOLDS, filter.up)}+`;
}

/** Whether the filter counts every technology, so none needs naming. */
function everyTech(filter: Filter): boolean {
  return TECH_CHOICES.every((choice) => filter.tech.includes(choice));
}

function techPhrase(filter: Filter): string {
  const names = TECH_CHOICES.filter((choice) =>
    filter.tech.includes(choice),
  ).map((choice) =>
    TECH_CHOICE_LABELS[choice].toLowerCase().replace("dsl", "DSL"),
  );
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
}

/** The picked ISPs as a list: "Spectrum or AT&T", and after three, "Spectrum, AT&T or 3 more". */
export function ispsPhrase(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length <= 3) {
    return `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
  }
  return `${names.slice(0, 2).join(", ")} or ${names.length - 2} more`;
}

/**
 * What the filter asks of a home: "can get 100/20+ over fiber or cable".
 * With every technology picked, any connection counts, so it names none.
 */
export function filterPhrase(
  filter: Filter,
  ispNames: readonly string[] = [],
): string {
  const parts = [`can get ${speedPhrase(filter)}`];
  if (!everyTech(filter)) parts.push(`over ${techPhrase(filter)}`);
  if (ispNames.length > 0) parts.push(`from ${ispsPhrase(ispNames)}`);
  if (filter.lowLatency) parts.push("with low latency");
  return parts.join(" ");
}

/**
 * What the filter asks of a home, for a panel beside the filter itself:
 * "can get 100/20+", naming the technologies only when they aren't the
 * usual ones, or all of them.
 */
export function panelPhrase(
  filter: Filter,
  ispNames: readonly string[] = [],
): string {
  const tech = new Set(filter.tech);
  const usual =
    tech.size === DEFAULT_FILTER.tech.length &&
    DEFAULT_FILTER.tech.every((choice) => tech.has(choice));
  const parts = [`can get ${speedPhrase(filter)}`];
  if (!usual && !everyTech(filter)) parts.push(`over ${techPhrase(filter)}`);
  if (ispNames.length > 0) parts.push(`from ${ispsPhrase(ispNames)}`);
  if (filter.lowLatency) parts.push("with low latency");
  return parts.join(" ");
}

/** The legend's title: the filter as a sentence. */
export function describeFilter(
  filter: Filter,
  ispNames: readonly string[] = [],
): string {
  return `Homes that ${filterPhrase(filter, ispNames)}`;
}

/** The legend's title when the map is colored by speed: "The fastest download over fiber or cable". */
export function describeBest(
  filter: Filter,
  ispNames: readonly string[] = [],
): string {
  const parts = ["The fastest download"];
  if (!everyTech(filter)) parts.push(`over ${techPhrase(filter)}`);
  if (filter.up > 1) {
    parts.push(`with ${tierLabel(UP_THRESHOLDS, filter.up)}+ up`);
  }
  if (ispNames.length > 0) parts.push(`from ${ispsPhrase(ispNames)}`);
  if (filter.lowLatency) parts.push("with low latency");
  return parts.join(" ");
}

/** The filter in a line, for a narrow screen's filter button: "100/20+ · fiber or cable". */
export function filterSummary(
  filter: Filter,
  ispNames: readonly string[] = [],
  colorBy: "share" | "best" = "share",
): string {
  const lead = colorBy === "best" ? "Best speed" : speedPhrase(filter);
  const parts = [lead];
  if (!everyTech(filter)) parts.push(techPhrase(filter));
  const [first, ...rest] = ispNames;
  if (first) parts.push(rest.length > 0 ? `${first} +${rest.length}` : first);
  if (filter.lowLatency) parts.push("low latency");
  return parts.join(" · ");
}

/**
 * The heading over the providers a filter or a price limit leaves out.
 * When one thing is all they lack, it says what: "Below 100/20 here",
 * "Over $50/mo here".
 */
export function shortOfFilter(
  filter: Filter,
  misses: ReadonlySet<"speed" | "price" | "other">,
  limit: number | null,
): string {
  const only = misses.size === 1 ? [...misses][0] : null;
  if (only === "price" && limit !== null) return `Over $${limit}/mo here`;
  const down = filter.down > 1 ? tierLabel(DOWN_THRESHOLDS, filter.down) : null;
  const up = filter.up > 1 ? tierLabel(UP_THRESHOLDS, filter.up) : null;
  if (only !== "speed" || (!down && !up)) return "Don't match your filters";
  if (down && up) return `Below ${down}/${up} here`;
  if (down) return `Below ${down}${down.endsWith("Gig") ? "" : " Mbps"} here`;
  return `Under ${up} Mbps up here`;
}

const DATE = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** A release's as-of date, as people write it: "June 30, 2025". */
export function asOfDate(asOf: string): string {
  return DATE.format(new Date(asOf));
}
