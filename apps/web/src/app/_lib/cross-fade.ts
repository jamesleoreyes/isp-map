import type { MapRef } from "react-map-gl/mapbox";
import { crossFade, easeInOut, fillOpacityAt } from "./blend";
import { type Copy, copyIds, FADE_MS, TOP } from "./coverage-buffer";

type MapInstance = ReturnType<MapRef["getMap"]>;

/**
 * Fades the cells from the copy that was on show to the one now in front,
 * setting both copies' opacity on every frame so each cell's color moves
 * evenly from the old to the new (blend.ts), then calls `done`. It returns
 * what stops it. The layers keep their own opacity from then on.
 */
export function crossFadeCopies(
  map: MapInstance,
  front: Copy,
  done: () => void,
): () => void {
  const incoming = copyIds(front).fill;
  const outgoing = copyIds(front === "a" ? "b" : "a").fill;
  const begun = performance.now();
  let frame = 0;
  const step = (now: number) => {
    const t = Math.min((now - begun) / FADE_MS, 1);
    const alpha = fillOpacityAt(map.getZoom());
    const opacity = crossFade(easeInOut(t), alpha, front === TOP);
    if (map.getLayer(incoming)) {
      map.setPaintProperty(incoming, "fill-opacity", opacity.incoming);
    }
    if (map.getLayer(outgoing)) {
      map.setPaintProperty(outgoing, "fill-opacity", opacity.outgoing);
    }
    if (t < 1) frame = requestAnimationFrame(step);
    else done();
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}
