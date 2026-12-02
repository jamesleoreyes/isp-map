import { DEFAULT_FILTER, type Filter, type TechChoice } from "@isp-map/core";

/** A common way to ask the map a question, set in one tap. */
export type Preset = {
  id: string;
  label: string;
  /** The service it asks for: everything but the providers, which it keeps. */
  service: Omit<Filter, "isps">;
};

const GROUND: TechChoice[] = ["fiber", "cable", "fixedWireless", "dsl"];

/**
 * The map's usual questions. Broadband is the FCC's benchmark and how the
 * map opens; calls and games want little speed but low latency; any speed
 * shows where a home can get any service on the ground at all.
 */
export const PRESETS: readonly Preset[] = [
  {
    id: "broadband",
    label: "Broadband",
    service: {
      tech: [...DEFAULT_FILTER.tech],
      down: DEFAULT_FILTER.down,
      up: DEFAULT_FILTER.up,
      lowLatency: DEFAULT_FILTER.lowLatency,
    },
  },
  {
    id: "gigabit",
    label: "Gigabit",
    service: { tech: GROUND, down: 5, up: 0, lowLatency: false },
  },
  {
    id: "fiber",
    label: "Fiber",
    service: { tech: ["fiber"], down: 1, up: 0, lowLatency: false },
  },
  {
    id: "calls",
    label: "Calls & gaming",
    service: { tech: GROUND, down: 3, up: 3, lowLatency: true },
  },
  {
    id: "any",
    label: "Any speed",
    service: { tech: GROUND, down: 1, up: 0, lowLatency: false },
  },
];

/** Whether a filter asks for just what a preset does, whatever its providers. */
export function isPreset(filter: Filter, preset: Preset): boolean {
  const { service } = preset;
  return (
    filter.down === service.down &&
    filter.up === service.up &&
    filter.lowLatency === service.lowLatency &&
    filter.tech.length === service.tech.length &&
    service.tech.every((tech) => filter.tech.includes(tech))
  );
}

/** The filter a preset sets, keeping the providers already chosen. */
export function applyPreset(filter: Filter, preset: Preset): Filter {
  return {
    ...preset.service,
    tech: [...preset.service.tech],
    isps: filter.isps,
  };
}
