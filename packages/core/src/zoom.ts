/** The H3 resolutions the data is kept at. 8 is the FCC's own, about 0.74 km² a cell. */
export const FINEST_RESOLUTION = 8;
export const COARSEST_RESOLUTION = 3;

export const RESOLUTIONS = [3, 4, 5, 6, 7, 8] as const;

/**
 * The resolution the map draws at each zoom, as [highest zoom, resolution].
 * Tuned by eye; past the last step it is the finest. The API and the site
 * both read this table, so a tile and the legend agree.
 */
const STEPS: ReadonlyArray<readonly [maxZoom: number, resolution: number]> = [
  [3, 3],
  [5, 4],
  [7, 5],
  [8, 6],
  [9, 7],
];

export function resolutionForZoom(zoom: number): number {
  const z = Math.floor(zoom);
  for (const [maxZoom, resolution] of STEPS) {
    if (z <= maxZoom) return resolution;
  }
  return FINEST_RESOLUTION;
}
