import type { ExpressionSpecification, Map as MapboxMap } from "mapbox-gl";
import type { BasemapColors } from "./map-colors";
import { addNextTo } from "./style-edits";

const BADGES = "isp-road-badges";
const IMAGES = { interstate: "isp-badge-interstate", route: "isp-badge-route" };

/** A badge's size in its image's own pixels, twice its size on screen so it stays sharp. */
const SIZE = { width: 48, height: 36, radius: 8, line: 3, ratio: 2 };

/** A rounded badge that stretches to fit a number, its corners kept round: a highway's, or a house's. */
export function addBadgeImage(
  map: MapboxMap,
  id: string,
  fill: string,
  edge: string,
): void {
  const { width, height, radius, line, ratio } = SIZE;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.beginPath();
  context.roundRect(line / 2, line / 2, width - line, height - line, radius);
  context.fillStyle = fill;
  context.fill();
  context.lineWidth = line;
  context.strokeStyle = edge;
  context.stroke();
  const image = context.getImageData(0, 0, width, height);
  // In a new scheme's colors, at the same size, so no badge moves.
  if (map.hasImage(id)) {
    map.updateImage(id, image);
    return;
  }
  const corner = radius + line;
  map.addImage(id, image, {
    pixelRatio: ratio,
    stretchX: [[corner, width - corner]],
    stretchY: [[corner, height - corner]],
    content: [radius, radius - ratio, width - radius, height - radius + ratio],
  });
}

const INTERSTATE: ExpressionSpecification = [
  "==",
  ["get", "shield"],
  "us-interstate",
];

/** Interstates at every zoom with roads; US highways too from a county's zoom. */
const BADGED: ExpressionSpecification = [
  "step",
  ["zoom"],
  INTERSTATE,
  9,
  ["match", ["get", "shield"], ["us-interstate", "us-highway"], true, false],
];

// Mapbox puts a highway's number on points of their own, spaced along it,
// until zoom 11, and on the road itself from there.
const ON_POINTS = 11;
const CARRIED: ExpressionSpecification = [
  "step",
  ["zoom"],
  ["==", ["geometry-type"], "Point"],
  ON_POINTS,
  ["==", ["geometry-type"], "LineString"],
];

/**
 * Badges with highways' numbers: "I-85" dark, "US 74" light, upright
 * wherever the road turns. They go over the street names and under the
 * names of places, which win any overlap.
 */
export function addRoadBadges(map: MapboxMap, colors: BasemapColors): void {
  addBadgeImage(map, IMAGES.interstate, colors.label, colors.halo);
  addBadgeImage(map, IMAGES.route, colors.paper, colors.labelMuted);
  addNextTo(
    map,
    {
      id: BADGES,
      type: "symbol",
      source: "composite",
      "source-layer": "road",
      minzoom: 6,
      filter: [
        "all",
        CARRIED,
        ["has", "ref"],
        ["<=", ["get", "reflen"], 3],
        BADGED,
      ],
      layout: {
        "symbol-placement": ["step", ["zoom"], "point", ON_POINTS, "line"],
        "symbol-spacing": 400,
        "text-rotation-alignment": "viewport",
        "icon-rotation-alignment": "viewport",
        "text-field": [
          "case",
          INTERSTATE,
          ["concat", "I-", ["get", "ref"]],
          ["concat", "US ", ["get", "ref"]],
        ],
        "text-font": ["DIN Pro Bold", "Arial Unicode MS Bold"],
        "text-size": 10,
        "icon-image": ["case", INTERSTATE, IMAGES.interstate, IMAGES.route],
        "icon-text-fit": "both",
        "icon-text-fit-padding": [1, 3, 1, 3],
        "symbol-sort-key": ["case", INTERSTATE, 0, 1],
        "text-padding": 6,
      },
      paint: {
        "text-color": ["case", INTERSTATE, colors.paper, colors.label],
      },
    },
    { over: "road-label-simple" },
  );
}
