import type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  Map as MapboxMap,
} from "mapbox-gl";

/** A value that changes with the zoom: linearly with a base of 1, faster further in with more. */
export function byZoom(
  base: number,
  ...stops: [number, unknown][]
): ExpressionSpecification {
  const curve = base === 1 ? ["linear"] : ["exponential", base];
  return ["interpolate", curve, ["zoom"], ...stops.flat()];
}

/** Sets a layer's paint properties, if the style has the layer. */
export function setPaint(
  map: MapboxMap,
  id: string,
  paint: Record<string, unknown>,
): void {
  if (!map.getLayer(id)) return;
  for (const [name, value] of Object.entries(paint)) {
    map.setPaintProperty(id, name as never, value as never);
  }
}

/**
 * Adds a layer once, just under one of the style's own or just over it.
 * Added already, it takes the paint it's given: a new scheme's colors.
 */
export function addNextTo(
  map: MapboxMap,
  layer: LayerSpecification,
  place: { under: string } | { over: string },
): void {
  if (map.getLayer(layer.id)) {
    if ("paint" in layer && layer.paint) setPaint(map, layer.id, layer.paint);
    return;
  }
  const layers = map.getStyle()?.layers ?? [];
  const anchor = "under" in place ? place.under : place.over;
  const index = layers.findIndex((each) => each.id === anchor);
  if (index === -1) return;
  map.addLayer(layer, "under" in place ? anchor : layers[index + 1]?.id);
}

/** Swaps one clause of a layer's filter for another, if the filter has it. */
export function swapClause(
  map: MapboxMap,
  id: string,
  from: FilterSpecification,
  to: FilterSpecification,
): void {
  const filter = map.getLayer(id) ? map.getFilter(id) : null;
  if (!Array.isArray(filter) || filter[0] !== "all") return;
  const before = JSON.stringify(from);
  const clauses = filter.map((clause) =>
    JSON.stringify(clause) === before ? to : clause,
  );
  map.setFilter(id, clauses as FilterSpecification);
}
