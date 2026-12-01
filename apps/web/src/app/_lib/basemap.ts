import type {
  ExpressionSpecification,
  FilterSpecification,
  Map as MapboxMap,
} from "mapbox-gl";
import { HOME_ZOOM, HOUSE_NUMBERS } from "./homes";
import type { BasemapColors } from "./map-colors";
import { addBadgeImage, addRoadBadges } from "./road-badges";
import { addNextTo, byZoom, setPaint, swapClause } from "./style-edits";

/*
 * Mapbox's light and dark styles, made to read over the coverage cells.
 * They're drawn for data to sit on, so their roads, borders and names are
 * faint, and their water is the grey of a cell where nothing matches: over
 * the cells, the map was hard to place. Here water draws over the cells,
 * highways get an edge and badges with their numbers, borders and names
 * are dark enough for any of the ramp's colors, and more towns are named.
 * The two styles share their layers' ids, so the same changes serve both,
 * each in its own colors, and a layer a style lacks is left alone.
 */

const SHORE = "isp-shore";
const ROAD_EDGE = "isp-road-edge";

/** A width for rivers and canals, and one for streams. */
function byWater(river: number, stream: number): ExpressionSpecification {
  return ["match", ["get", "class"], ["canal", "river"], river, stream];
}

/** Water with a shore round it. It's over the cells, so a hexagon stops at a lake's edge. */
function restyleWater(map: MapboxMap, colors: BasemapColors): void {
  setPaint(map, "water", { "fill-color": colors.water });
  setPaint(map, "waterway", {
    "line-color": colors.shore,
    "line-width": byZoom(
      1.3,
      [8, byWater(0.5, 0)],
      [12, byWater(1.6, 0.5)],
      [20, byWater(8, 3)],
    ),
  });
  addNextTo(
    map,
    {
      id: SHORE,
      type: "line",
      source: "composite",
      "source-layer": "water",
      paint: {
        "line-color": colors.shore,
        "line-width": byZoom(1, [5, 0.4], [12, 1.1]),
      },
    },
    { over: "water" },
  );
}

/** A width for each class of road: highways, primary roads, secondary and tertiary ones, links and streets, then the rest. */
function byClass(
  highway: number,
  primary: number,
  secondary: number,
  street: number,
  rest: number,
): ExpressionSpecification {
  return [
    "match",
    ["get", "class"],
    ["motorway", "trunk"],
    highway,
    "primary",
    primary,
    ["secondary", "tertiary"],
    secondary,
    ["motorway_link", "trunk_link", "primary_link", "street", "street_limited"],
    street,
    rest,
  ];
}

/** Mapbox's widths at street zooms, with highways and primary roads wider below them. */
const ROAD_WIDTH = byZoom(
  1.5,
  [5, byClass(0.7, 0.45, 0.06, 0, 0)],
  [9, byClass(1.9, 1.2, 0.5, 0.2, 0)],
  [13, byClass(3.4, 2.6, 1.6, 0.7, 0.3)],
  [18, byClass(19.2, 18, 15.6, 10.8, 6)],
  [22, byClass(192, 180, 156, 108, 60)],
);

/** A highway's edge, a little wider than the highway. */
const EDGE_WIDTH = byZoom(
  1.5,
  [5, 1.7],
  [9, 3.4],
  [13, 5.4],
  [18, 22.4],
  [22, 204],
);

// The style draws bridges only at street zooms, which left a gap wherever a
// highway crosses water; below them, a bridge is drawn as road.
const ON_GROUND: FilterSpecification = [
  "match",
  ["get", "structure"],
  ["none", "ford"],
  true,
  false,
];
const ON_GROUND_OR_BRIDGE: FilterSpecification = [
  "step",
  ["zoom"],
  ["match", ["get", "structure"], ["none", "ford", "bridge"], true, false],
  13,
  ON_GROUND,
];

/** Roads, with an edge under each highway that holds on light cells and dark ones. */
function restyleRoads(map: MapboxMap, colors: BasemapColors): void {
  setPaint(map, "road-simple", {
    "line-color": colors.road,
    "line-width": ROAD_WIDTH,
  });
  setPaint(map, "bridge-simple", { "line-color": colors.road });
  swapClause(map, "road-simple", ON_GROUND, ON_GROUND_OR_BRIDGE);
  addNextTo(
    map,
    {
      id: ROAD_EDGE,
      type: "line",
      source: "composite",
      "source-layer": "road",
      minzoom: 5,
      filter: [
        "all",
        ["match", ["get", "class"], ["motorway", "trunk"], true, false],
        ON_GROUND_OR_BRIDGE,
        ["==", ["geometry-type"], "LineString"],
      ],
      layout: { "line-join": "round" },
      paint: { "line-color": colors.roadEdge, "line-width": EDGE_WIDTH },
    },
    { under: "road-simple" },
  );
}

/** Borders, dark, over a halo that sets them apart from the cells at every zoom. */
function restyleBorders(map: MapboxMap, colors: BasemapColors): void {
  setPaint(map, "admin-1-boundary-bg", {
    "line-color": colors.halo,
    "line-opacity": 1,
    "line-width": byZoom(1, [3, 2.5], [12, 6]),
    "line-blur": byZoom(1, [3, 0], [12, 1.5]),
  });
  if (map.getLayer("admin-1-boundary-bg")) {
    map.setLayerZoomRange("admin-1-boundary-bg", 3, 24);
  }
  setPaint(map, "admin-0-boundary-bg", { "line-color": colors.halo });
  setPaint(map, "admin-1-boundary", {
    "line-color": colors.border,
    "line-width": byZoom(1, [3, 0.7], [7, 1.3], [12, 2.2]),
  });
  setPaint(map, "admin-0-boundary", { "line-color": colors.border });
}

// The style names only a region's largest places; more are named as the map
// zooms in.
const FEW_PLACES: FilterSpecification = ["<=", ["get", "filterrank"], 2];
const MORE_PLACES: FilterSpecification = [
  "step",
  ["zoom"],
  FEW_PLACES,
  8,
  ["<=", ["get", "filterrank"], 3],
  10,
  ["<=", ["get", "filterrank"], 4],
];

/** Names, with a halo that holds on any cell: the largest places darkest, water's in its own color. */
function restyleLabels(map: MapboxMap, colors: BasemapColors): void {
  const text = (ids: string[], color: unknown, halo: number) => {
    for (const id of ids) {
      setPaint(map, id, {
        "text-color": color,
        "text-halo-color": colors.halo,
        "text-halo-width": halo,
        "text-halo-blur": 0.4,
      });
    }
  };
  const byRank: ExpressionSpecification = [
    "step",
    ["get", "symbolrank"],
    colors.label,
    11,
    colors.labelMuted,
    16,
    colors.labelFaint,
  ];
  text(["settlement-major-label"], byRank, 1.8);
  text(["settlement-minor-label"], byRank, 1.6);
  text(["state-label", "country-label"], colors.labelMuted, 1.6);
  text(["airport-label"], colors.labelMuted, 1.4);
  text(
    ["settlement-subdivision-label", "road-label-simple"],
    colors.labelFaint,
    1.4,
  );
  text(
    ["poi-label", "natural-point-label", "natural-line-label"],
    colors.labelFaint,
    1.3,
  );
  text(
    ["water-point-label", "water-line-label", "waterway-label"],
    colors.labelWater,
    1.3,
  );
  setPaint(map, "state-label", { "text-opacity": 0.9 });
  if (map.getLayer("settlement-minor-label")) {
    map.setLayoutProperty("settlement-minor-label", "text-font", [
      "DIN Pro Medium",
      "Arial Unicode MS Regular",
    ]);
  }
  for (const id of ["settlement-major-label", "settlement-minor-label"]) {
    swapClause(map, id, FEW_PLACES, MORE_PLACES);
  }
}

/**
 * House numbers, once the map is close enough to pick a home by them, and
 * the badge the one under the pointer is marked with: see homes.ts.
 */
function addHouseNumbers(map: MapboxMap, colors: BasemapColors): void {
  addBadgeImage(map, "isp-badge-home", colors.paper, colors.accent);
  addNextTo(
    map,
    {
      id: HOUSE_NUMBERS,
      type: "symbol",
      source: "composite",
      "source-layer": "housenum_label",
      minzoom: HOME_ZOOM,
      layout: {
        "text-field": ["get", "house_num"],
        "text-font": ["DIN Pro Regular", "Arial Unicode MS Regular"],
        "text-size": 10.5,
        "text-padding": 2,
      },
      paint: {
        "text-color": colors.labelFaint,
        "text-halo-color": colors.halo,
        "text-halo-width": 1,
      },
    },
    { under: "road-label-simple" },
  );
}

/** The styles restyled already. A change of scheme brings a new one, as Mapbox drew it. */
const restyled = new WeakSet<object>();

/**
 * Restyles the map's style for the cells, once. Mapbox reports a style's
 * data first as it loads it, before drawing anything, so calling this on
 * each report means the map never shows Mapbox's own colors.
 */
export function restyleBasemap(
  map: MapboxMap,
  readColors: () => BasemapColors,
): void {
  const style = map.style;
  if (!style || restyled.has(style)) return;
  // Marked first: the restyle's own changes report the style's data again.
  restyled.add(style);
  const colors = readColors();
  restyleWater(map, colors);
  restyleRoads(map, colors);
  restyleBorders(map, colors);
  restyleLabels(map, colors);
  addHouseNumbers(map, colors);
  addRoadBadges(map, colors);
}

/** The style's first water layer. The cells go under it, so water draws over them. */
export function firstWaterLayer(map: MapboxMap): string | undefined {
  return map
    .getStyle()
    ?.layers.find(
      (layer) =>
        "source-layer" in layer &&
        (layer["source-layer"] === "water" ||
          layer["source-layer"] === "waterway"),
    )?.id;
}
