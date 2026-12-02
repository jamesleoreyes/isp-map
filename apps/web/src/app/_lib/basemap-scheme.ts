import type {
  LayerSpecification,
  Map as MapboxMap,
  StyleSpecification,
} from "mapbox-gl";
import { MAPBOX_TOKEN } from "./settings.ts";
import { setPaint } from "./style-edits.ts";
import type { Scheme } from "./use-theme.ts";

/*
 * The basemap through a change of scheme. Mapbox's light and dark styles
 * have the same layers, sources and fonts, and neither draws an icon of its
 * own: they differ only in their colors. So the map keeps the style it was
 * made with, restyled once for the cells (basemap.ts), and a change of
 * scheme recolors it in place with the other style's colors. Nothing else
 * is fetched or laid out again, and the new colors land in the frame the
 * page's own do, so the map changes with the rest.
 */

/** Mapbox's style for each scheme. */
const STYLE_IDS: Record<Scheme, string> = {
  light: "light-v11",
  dark: "dark-v11",
};

/** The style the map is made with, in the scheme it's made in. */
export function styleUrl(scheme: Scheme): string {
  return `mapbox://styles/mapbox/${STYLE_IDS[scheme]}`;
}

/** Where Mapbox's Styles API serves a scheme's style. */
export function sheetUrl(scheme: Scheme, token = MAPBOX_TOKEN): string {
  const id = STYLE_IDS[scheme];
  return `https://api.mapbox.com/styles/v1/mapbox/${id}?access_token=${encodeURIComponent(token)}`;
}

/** What a style's colors are written in: its layers' paint, and its fog. */
export type Sheet = Pick<StyleSpecification, "layers" | "fog">;
type Paint = Record<string, unknown>;

const sheets = new Map<Scheme, Sheet>();
const pending = new Map<Scheme, Promise<Sheet | null>>();

function isSheet(value: unknown): value is Sheet {
  return (
    typeof value === "object" &&
    value !== null &&
    Array.isArray((value as Sheet).layers)
  );
}

async function fetchSheet(scheme: Scheme): Promise<Sheet | null> {
  try {
    const response = await fetch(sheetUrl(scheme));
    const sheet: unknown = response.ok ? await response.json() : null;
    return isSheet(sheet) ? sheet : null;
  } catch {
    return null;
  }
}

/** A scheme's style, once it's been fetched. */
export function sheetFor(scheme: Scheme): Sheet | undefined {
  return sheets.get(scheme);
}

/**
 * Fetches a scheme's style once, for its colors: null when Mapbox can't
 * give it, and the next call asks again.
 */
export function loadSheet(scheme: Scheme): Promise<Sheet | null> {
  const known = sheets.get(scheme);
  if (known) return Promise.resolve(known);
  const load =
    pending.get(scheme) ??
    fetchSheet(scheme).then((sheet) => {
      pending.delete(scheme);
      if (sheet) sheets.set(scheme, sheet);
      return sheet;
    });
  pending.set(scheme, load);
  return load;
}

/** Fetches both schemes' styles ahead of a choice between them, so the one picked is at hand. */
export function loadSheets(): void {
  void loadSheet("light");
  void loadSheet("dark");
}

/** The styles restyled already. */
const restyled = new WeakSet<object>();

/**
 * Restyles the map's style for the cells, once. Mapbox reports a style's
 * data first as it loads it, before drawing anything, so calling this on
 * each report means the map never shows Mapbox's own colors.
 */
export function restyleOnce(map: MapboxMap, restyle: () => void): void {
  const style = map.style;
  if (!style || restyled.has(style)) return;
  // Marked first: the restyle's own changes report the style's data again.
  restyled.add(style);
  restyle();
}

function paintOf(layer: LayerSpecification): Paint {
  return "paint" in layer && layer.paint ? (layer.paint as Paint) : {};
}

/**
 * Each layer's paint as `to` writes it, with what only `from` sets cleared
 * back to Mapbox's defaults, so nothing of the old scheme stays.
 */
export function paintChanges(to: Sheet, from?: Sheet): [string, Paint][] {
  const before = new Map(
    from?.layers.map((layer) => [layer.id, paintOf(layer)] as const),
  );
  return to.layers.map((layer) => {
    const cleared = Object.keys(before.get(layer.id) ?? {}).map(
      (name) => [name, undefined] as const,
    );
    return [layer.id, { ...Object.fromEntries(cleared), ...paintOf(layer) }];
  });
}

// Mapbox's own fade from one paint value to the next, and none.
const USUAL = { duration: 300, delay: 0 };
const AT_ONCE = { duration: 0, delay: 0 };

/**
 * Gives the map another scheme's colors in place: Mapbox's for each of its
 * layers, as `to` writes them, then the site's own changes over them in the
 * new scheme (`restyle`). Mapbox fades a paint change over 300 ms; the
 * fades are held off until the next frame is drawn, so all of it lands in
 * that frame, the cells' new colors too.
 */
export function recolorBasemap(
  map: MapboxMap,
  { to, from }: { to: Sheet; from?: Sheet },
  restyle: () => void,
): void {
  const style = map.style;
  if (!style) return;
  style.setTransition(AT_ONCE);
  for (const [id, paint] of paintChanges(to, from)) setPaint(map, id, paint);
  if (to.fog) map.setFog(to.fog);
  restyle();
  map.once("render", () => map.style?.setTransition(USUAL));
}
