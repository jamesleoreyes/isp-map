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
  /** A hexagon lit for a moment where the camera lands on an address. */
  flash: string;
  /** The basemap's own ground, which washes over cells the legend leaves out. */
  paper: string;
};

/** What the map's colors stand for: the share of homes that match, or the best download on offer. */
export type ColorBy = "share" | "best";

/** How the map colors its cells: by what, and the slowest download the filter counts, as a tier. */
export type Coloring = { by: ColorBy; minDown: number };

/** The basemap's colors, drawn over the cells. */
export type BasemapColors = {
  water: string;
  shore: string;
  road: string;
  /** The edge drawn along a highway. */
  roadEdge: string;
  border: string;
  /** Names of places, from the largest places to the least. */
  label: string;
  labelMuted: string;
  labelFaint: string;
  labelWater: string;
  /** What sets a name or a border apart from what's under it. */
  halo: string;
  /** What a highway's badge is filled with. */
  paper: string;
  /** What marks what a click would pick: the house number under the pointer. */
  accent: string;
};

/**
 * A color as Mapbox reads it. The site's build writes a translucent color
 * as four- or eight-digit hex, which Mapbox doesn't take, so those become
 * rgba(); anything else passes as it is.
 */
export function mapboxColor(value: string): string {
  const hex = /^#([\da-f]{4}|[\da-f]{8})$/i.exec(value)?.[1];
  if (!hex) return value;
  const long =
    hex.length === 4 ? [...hex].map((digit) => digit + digit).join("") : hex;
  const channel = (at: number) => Number.parseInt(long.slice(at, at + 2), 16);
  const alpha = Math.round((channel(6) / 255) * 1000) / 1000;
  return `rgba(${channel(0)}, ${channel(2)}, ${channel(4)}, ${alpha})`;
}

/** Reads the page's --map-* variables, as Mapbox takes them. */
function reader(): (name: string) => string {
  const style = getComputedStyle(document.documentElement);
  return (name) => mapboxColor(style.getPropertyValue(`--map-${name}`).trim());
}

export function readMapColors(): MapColors {
  const read = reader();
  return {
    none: read("none"),
    ramp: [1, 2, 3, 4, 5].map((i) => read(`ramp-${i}`)),
    tiers: [1, 2, 3, 4, 5, 6].map((i) => read(`tier-${i}`)),
    outline: read("outline"),
    hover: read("hover"),
    flash: read("flash"),
    paper: read("paper"),
  };
}

export function readBasemapColors(): BasemapColors {
  const read = reader();
  return {
    water: read("water"),
    shore: read("shore"),
    road: read("road"),
    roadEdge: read("road-edge"),
    border: read("border"),
    label: read("label"),
    labelMuted: read("label-muted"),
    labelFaint: read("label-faint"),
    labelWater: read("label-water"),
    halo: read("halo"),
    paper: read("paper"),
    accent: read("accent"),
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
