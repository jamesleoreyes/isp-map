import type { MapRef } from "react-map-gl/mapbox";

// How long the panel takes to slide in or out: quick to start, gentle to land.
const SLIDE_MS = 240;
const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

/**
 * What the dock lays out: the page's root, which holds the panel's width
 * and the room the map leaves it; the panel; the toolbar that rides its
 * edge; the map; and whether to do it all at once, with no motion.
 */
export type DockParts = {
  root: HTMLElement;
  aside: HTMLElement | null;
  toolbar: HTMLElement | null;
  map: MapRef | null;
  still: boolean;
};

/**
 * Resizes the map to the box it's laid out in now, keeping what's on it
 * where it is from its left edge. Mapbox keeps the middle, so the new
 * middle is found first, on the map as it's drawn. It's the site's own
 * move, with no event, so the page's address doesn't follow it, and
 * Mapbox draws it on its next frame, before the page is painted again.
 */
export function resizeKeepingLeft(map: MapRef): void {
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  const drawn = map.getCanvas();
  if (drawn.clientWidth === width && drawn.clientHeight === height) return;
  const center = map.unproject([width / 2, height / 2]);
  map.resize();
  map.jumpTo({ center });
}

/** A change as it plays: its animations, and how it ends, played out or cut short. */
type Phase = { animations: readonly Animation[]; end: () => void };

/** The change playing, one at a time: a new one ends the last at once, as it would have ended. */
function createPlaying() {
  let phase: Phase | null = null;
  return {
    /** Ends the change playing, if one is, at once. */
    cut() {
      const current = phase;
      phase = null;
      if (!current) return;
      for (const animation of current.animations) animation.cancel();
      current.end();
    },
    /** Starts a change, and gives back what ends it once it's played, unless another has cut it short. */
    start(animations: readonly Animation[], end: () => void): () => void {
      const mine = { animations, end };
      phase = mine;
      return () => {
        if (phase !== mine) return;
        phase = null;
        end();
      };
    },
  };
}

type Playing = ReturnType<typeof createPlaying>;

/** Slides an element across, from `from` pixels to `to`. */
function slide(
  element: HTMLElement,
  from: number,
  to: number,
  fill: FillMode = "none",
): Animation {
  return element.animate(
    [{ translate: `${from}px 0` }, { translate: `${to}px 0` }],
    { duration: SLIDE_MS, easing: EASE, fill },
  );
}

/** Calls `then` once the map has stopped, as it may not have after a pick's move. */
function whenStill(map: MapRef | null, then: () => void): void {
  const live = map?.getMap();
  if (live?.isMoving()) live.once("moveend", then);
  else then();
}

const setWidth = (root: HTMLElement, name: "--side" | "--dock", rem: number) =>
  root.style.setProperty(name, `${rem}rem`);

/**
 * Opening the panel, or growing it as a place joins: it takes its width at
 * once, so whatever measures it finds it as it'll be, and slides in over
 * the map, the toolbar riding its edge. Once it's in and the map has
 * stopped, the map narrows to the room it leaves, so a pick's move, made
 * as the panel slides, is made over a map that keeps its size.
 */
function grow(playing: Playing, parts: DockParts, width: number): void {
  const { root, aside, toolbar, map } = parts;
  const before = aside?.hasAttribute("data-shown") ? aside.offsetWidth : 0;
  aside?.setAttribute("data-shown", "true");
  setWidth(root, "--side", width);
  const delta = (aside?.offsetWidth ?? 0) - before;
  let ride: Animation | null = null;
  const dock = () => {
    setWidth(root, "--dock", width);
    if (map) resizeKeepingLeft(map);
    ride?.cancel();
  };
  if (parts.still || !aside || delta <= 0) {
    dock();
    return;
  }
  const enter = slide(aside, delta, 0);
  ride = toolbar && slide(toolbar, 0, 0 - delta, "forwards");
  const end = playing.start(ride ? [enter, ride] : [enter], dock);
  enter.finished.then(
    () => whenStill(map, end),
    () => {},
  );
}

/**
 * Narrowing the open panel, as a place is taken out: the map widens into
 * the room it gives back at once, and the panel, at its new width, slides
 * across to its new edge from where its old one was, the toolbar with it.
 * Its color runs on past its right edge (selection-panel.tsx), so no gap
 * opens behind it.
 */
function shrink(playing: Playing, parts: DockParts, width: number): void {
  const { root, aside, toolbar, map } = parts;
  const before = aside?.offsetWidth ?? 0;
  setWidth(root, "--side", width);
  setWidth(root, "--dock", width);
  if (map) resizeKeepingLeft(map);
  const delta = before - (aside?.offsetWidth ?? 0);
  if (parts.still || !aside || delta <= 0) return;
  const back = [aside, toolbar].flatMap((element) =>
    element ? [slide(element, 0 - delta, 0)] : [],
  );
  const end = playing.start(back, () => {});
  back[0]?.finished.then(end, () => {});
}

/**
 * Closing the panel: the map widens under it at once, and the panel, as
 * wide as it was, slides off it, the toolbar riding its edge back to the
 * corner. Once it's out, it's hidden.
 */
function close(playing: Playing, parts: DockParts): void {
  const { root, aside, toolbar, map } = parts;
  const width = aside?.offsetWidth ?? 0;
  setWidth(root, "--dock", 0);
  if (map) resizeKeepingLeft(map);
  const hide = () => {
    aside?.removeAttribute("data-shown");
    setWidth(root, "--side", 0);
  };
  if (parts.still || !aside || width === 0) {
    hide();
    return;
  }
  const leave = slide(aside, 0, width, "forwards");
  const ride = toolbar && slide(toolbar, 0 - width, 0);
  const end = playing.start(ride ? [leave, ride] : [leave], () => {
    hide();
    leave.cancel();
  });
  leave.finished.then(end, () => {});
}

/**
 * The panel beside the map on a wide screen, and the map that makes room
 * for it, as the panel's width changes, in rem (side-width.ts): it grows as
 * it opens or a place joins, and narrows as one's taken out, or it closes.
 * A change while another plays ends that one first, as it would have ended.
 */
export function createDock() {
  const playing = createPlaying();
  let side = 0;
  return {
    to(width: number, parts: DockParts): void {
      if (width === side) return;
      playing.cut();
      const from = side;
      side = width;
      if (width > from) grow(playing, parts, width);
      else if (width > 0) shrink(playing, parts, width);
      else close(playing, parts);
    },
  };
}
