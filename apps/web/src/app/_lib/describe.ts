import {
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

function techPhrase(filter: Filter): string {
  const names = TECH_CHOICES.filter((choice) =>
    filter.tech.includes(choice),
  ).map((choice) =>
    TECH_CHOICE_LABELS[choice].toLowerCase().replace("dsl", "DSL"),
  );
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
}

/** The legend's title: the filter as a sentence. */
export function describeFilter(filter: Filter, ispName?: string): string {
  const parts = [
    `Homes that can get ${speedPhrase(filter)}`,
    `over ${techPhrase(filter)}`,
  ];
  if (ispName) parts.push(`from ${ispName}`);
  if (filter.lowLatency) parts.push("with low latency");
  return parts.join(" ");
}
