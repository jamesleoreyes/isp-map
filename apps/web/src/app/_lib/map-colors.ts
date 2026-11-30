/**
 * The map's colors, read from theme.css's --map-* variables, which are the
 * only place they're written. Mapbox paints with plain color strings, so
 * they're read once the page has its styles.
 */
export type MapColors = {
  none: string;
  ramp: string[];
  outline: string;
  hover: string;
};

export function readMapColors(): MapColors {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return {
    none: read("--map-none"),
    ramp: [1, 2, 3, 4, 5].map((i) => read(`--map-ramp-${i}`)),
    outline: read("--map-outline"),
    hover: read("--map-hover"),
  };
}

/** The share stops the ramp's five colors sit at, in percent. */
export const RAMP_STOPS = [1, 25, 50, 75, 100];

/** Grey where homes are but none match; otherwise the ramp, by share. */
export function fillColor(colors: MapColors): unknown[] {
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
