/*
 * How opaque the cells are, and how two copies of them blend from one set
 * of colors to the next (see cross-fade.ts).
 */

// More opaque far out, where the cells are small, and less close in, where
// the streets under them count.
const NEAR = { zoom: 12, opacity: 0.6 };
const FAR = { zoom: 4, opacity: 0.85 };

/** The cells' opacity by zoom, as Mapbox draws it. */
export const FILL_OPACITY = [
  "interpolate",
  ["linear"],
  ["zoom"],
  FAR.zoom,
  FAR.opacity,
  NEAR.zoom,
  NEAR.opacity,
];

/** The same, read at one zoom. */
export function fillOpacityAt(zoom: number): number {
  const along = (zoom - FAR.zoom) / (NEAR.zoom - FAR.zoom);
  const t = Math.min(Math.max(along, 0), 1);
  return FAR.opacity + (NEAR.opacity - FAR.opacity) * t;
}

/** Eases a fade in and out, as a color change does. */
export const easeInOut = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

/**
 * Both copies' opacities a share `t` of the way from the outgoing copy's
 * colors to the incoming one's, for cells drawn at `alpha`. The cells are
 * translucent, so two copies over each other read darker than either: the
 * copy on top fades evenly, and the one under it makes up for the light
 * the top one lets through, so what shows is exactly the two colors mixed.
 */
export function crossFade(
  t: number,
  alpha: number,
  incomingOnTop: boolean,
): { incoming: number; outgoing: number } {
  if (incomingOnTop) {
    const top = t * alpha;
    return { incoming: top, outgoing: ((1 - t) * alpha) / (1 - top) };
  }
  const top = (1 - t) * alpha;
  return { incoming: (t * alpha) / (1 - top), outgoing: top };
}
