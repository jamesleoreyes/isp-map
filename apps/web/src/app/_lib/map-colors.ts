/**
 * The map's colors, read from theme.css's --map-* variables, which are the
 * only place they're written. Mapbox paints with plain color strings, so
 * they're read once the page has its styles.
 */
export type MapColors = {
  none: string;
  ramp: string[];
  /** One color for each download tier, 1 (any speed) to 6 (2 Gig). */
  tiers: string[];
  outline: string;
  hover: string;
};

/** What the map's colors stand for: the share of homes that match, or the best download on offer. */
export type ColorBy = "share" | "best";

/** How the map colors its cells: by what, and the slowest download the filter counts, as a tier. */
export type Coloring = { by: ColorBy; minDown: number };

export function readMapColors(): MapColors {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return {
    none: read("--map-none"),
    ramp: [1, 2, 3, 4, 5].map((i) => read(`--map-ramp-${i}`)),
    tiers: [1, 2, 3, 4, 5, 6].map((i) => read(`--map-tier-${i}`)),
    outline: read("--map-outline"),
    hover: read("--map-hover"),
  };
}

/** The share stops the ramp's five colors sit at, in percent. */
export const RAMP_STOPS = [1, 25, 50, 75, 100];

/**
 * Grey where homes are but none match; otherwise the ramp, by share. Colored
 * by speed: grey where the best download the filter's technologies and
 * upload reach is under its download, otherwise that tier's own color.
 */
export function fillColor(colors: MapColors, coloring: Coloring): unknown[] {
  if (coloring.by === "best") {
    return [
      "case",
      ["<", ["get", "b"], Math.max(1, coloring.minDown)],
      colors.none,
      [
        "interpolate",
        ["linear"],
        ["get", "b"],
        ...colors.tiers.flatMap((color, i) => [i + 1, color]),
      ],
    ];
  }
  return [
    "case",
    ["==", ["get", "m"], 0],
    colors.none,
    [
      "interpolate",
      ["linear"],
      ["get", "s"],
      ...RAMP_STOPS.flatMap((stop, i) => [stop, colors.ramp[i] ?? colors.none]),
    ],
  ];
}
