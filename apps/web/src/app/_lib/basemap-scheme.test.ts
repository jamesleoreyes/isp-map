import assert from "node:assert/strict";
import { test } from "node:test";
import type { FogSpecification, Map as MapboxMap } from "mapbox-gl";
import {
  loadSheet,
  paintChanges,
  recolorBasemap,
  restyleOnce,
  type Sheet,
  sheetFor,
  sheetUrl,
  styleUrl,
} from "./basemap-scheme.ts";

const light: Sheet = {
  layers: [
    { id: "land", type: "background", paint: { "background-color": "white" } },
    {
      id: "water",
      type: "fill",
      source: "composite",
      "source-layer": "water",
      paint: { "fill-color": "lightblue", "fill-opacity": 0.9 },
    },
  ],
  fog: { color: "white" },
};

const dark: Sheet = {
  layers: [
    { id: "land", type: "background", paint: { "background-color": "black" } },
    {
      id: "water",
      type: "fill",
      source: "composite",
      "source-layer": "water",
      paint: { "fill-color": "navy" },
    },
  ],
  fog: { color: "black" },
};

/** A map that logs what's done to it, with only the layers it's given, and draws a frame when asked. */
function fakeMap(layers: string[]) {
  const log: string[] = [];
  let drawn: (() => void) | null = null;
  const map = {
    style: {
      setTransition: ({ duration }: { duration: number }) =>
        log.push(`fade ${duration}`),
    },
    getLayer: (id: string) => (layers.includes(id) ? { id } : undefined),
    setPaintProperty: (id: string, name: string, value: unknown) =>
      log.push(`${id} ${name} ${String(value)}`),
    setFog: (fog: FogSpecification) => log.push(`fog ${String(fog.color)}`),
    once: (type: string, listener: () => void) => {
      assert.equal(type, "render");
      drawn = listener;
    },
  };
  return { map: map as unknown as MapboxMap, log, draw: () => drawn?.() };
}

test("the map is made in its scheme's style, and the other's colors come from Mapbox's Styles API", () => {
  assert.equal(styleUrl("light"), "mapbox://styles/mapbox/light-v11");
  assert.equal(
    sheetUrl("dark", "pk.test"),
    "https://api.mapbox.com/styles/v1/mapbox/dark-v11?access_token=pk.test",
  );
});

test("another scheme's paint clears what only the old one set", () => {
  assert.deepEqual(paintChanges(dark, light), [
    ["land", { "background-color": "black" }],
    ["water", { "fill-color": "navy", "fill-opacity": undefined }],
  ]);
  assert.deepEqual(
    paintChanges(dark)[1],
    ["water", { "fill-color": "navy" }],
    "with nothing known of the old scheme, nothing is cleared",
  );
});

test("a change of scheme recolors the map in place, with no fade, the site's colors over Mapbox's", () => {
  const { map, log, draw } = fakeMap(["land", "water"]);
  recolorBasemap(map, { to: dark, from: light }, () => log.push("restyle"));
  assert.deepEqual(log, [
    "fade 0",
    "land background-color black",
    "water fill-color navy",
    "water fill-opacity undefined",
    "fog black",
    "restyle",
  ]);
  draw();
  assert.equal(log.at(-1), "fade 300", "Mapbox's fades come back once drawn");
});

test("a layer the map doesn't have is left alone", () => {
  const { map, log } = fakeMap(["water"]);
  recolorBasemap(map, { to: dark }, () => {});
  assert.ok(!log.some((line) => line.startsWith("land")));
  assert.ok(log.includes("water fill-color navy"));
});

test("a style is restyled once, however often Mapbox reports its data", () => {
  let restyles = 0;
  const map = { style: {} } as unknown as MapboxMap;
  restyleOnce(map, () => restyles++);
  restyleOnce(map, () => restyles++);
  assert.equal(restyles, 1);
  restyleOnce({ style: {} } as unknown as MapboxMap, () => restyles++);
  assert.equal(restyles, 2, "a new style is restyled too");
});

test("a scheme's style is fetched once, and asked for again after a failure", async (t) => {
  const asked: string[] = [];
  let failing = true;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    asked.push(url);
    return failing ? new Response("", { status: 503 }) : Response.json(dark);
  });
  assert.equal(await loadSheet("dark"), null);
  assert.equal(sheetFor("dark"), undefined);
  failing = false;
  const [first, second] = await Promise.all([
    loadSheet("dark"),
    loadSheet("dark"),
  ]);
  assert.deepEqual(first, dark);
  assert.equal(second, first, "two asks at once share one fetch");
  assert.equal(sheetFor("dark"), first);
  await loadSheet("dark");
  assert.deepEqual(asked, [sheetUrl("dark"), sheetUrl("dark")]);
});
