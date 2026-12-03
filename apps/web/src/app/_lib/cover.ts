import type { MapRef } from "react-map-gl/mapbox";
import { SHEET_SNAP_POINTS } from "./camera.ts";

/** How much of the map's edges the cards over it cover, in pixels: the room they leave is what's between. */
export type Cover = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

/** A box on the map, in pixels from its top left. */
export type Box = { left: number; top: number; right: number; bottom: number };

// On a narrow screen the search card covers the top, and the sheet, which
// opens at its first snap point, the foot.
const SEARCH_CARD = 132;
const SHEET_SHARE = SHEET_SNAP_POINTS[0] ?? 0.45;

// The room the cards leave starts this far from each of them.
const GAP = 12;

/**
 * Where an element is laid out on the page, as its offsets have it: a
 * transform moves what's drawn, not this, so a panel sliding in counts
 * where it's coming to rest.
 */
function laidOut(element: HTMLElement): Box {
  let x = 0;
  let y = 0;
  for (
    let at: Element | null = element;
    at instanceof HTMLElement;
    at = at.offsetParent
  ) {
    x += at.offsetLeft;
    y += at.offsetTop;
  }
  return {
    left: x,
    top: y,
    right: x + element.offsetWidth,
    bottom: y + element.offsetHeight,
  };
}

const areaOf = (box: Box) => (box.right - box.left) * (box.bottom - box.top);

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * The cards over a wide screen's map, as boxes on it with a gap around
 * each: the search card, the legend, and while it's open, the side panel.
 * A card beside the map, as the panel is once the map has made room for
 * it (dock.ts), covers none of it.
 */
function cardsOver(map: MapRef, open: boolean): Box[] {
  const container = map.getContainer();
  const origin = laidOut(container);
  const whole = {
    left: 0,
    top: 0,
    right: origin.right - origin.left,
    bottom: origin.bottom - origin.top,
  };
  const slots = ["search-card", "legend-card", ...(open ? ["side-panel"] : [])];
  return slots.flatMap((slot) => {
    const card = container.ownerDocument?.querySelector<HTMLElement>(
      `[data-slot=${slot}]`,
    );
    if (!card?.offsetWidth) return [];
    const box = laidOut(card);
    const over = {
      left: box.left - origin.left,
      top: box.top - origin.top,
      right: box.right - origin.left,
      bottom: box.bottom - origin.top,
    };
    if (!overlaps(over, whole)) return [];
    return [
      {
        left: over.left - GAP,
        top: over.top - GAP,
        right: over.right + GAP,
        bottom: over.bottom + GAP,
      },
    ];
  });
}

/** Where a box might start or end along one of the map's sides: its ends, and each card's, inside them. */
function edgesOf(
  cards: readonly Box[],
  size: number,
  ends: (card: Box) => [number, number],
): number[] {
  const inside = cards
    .flatMap(ends)
    .map((at) => Math.min(size, Math.max(0, at)));
  return [...new Set([0, size, ...inside])].sort((a, b) => a - b);
}

/** Every span between two of the edges. */
function spansOf(edges: readonly number[]): [number, number][] {
  return edges.flatMap((from, i) =>
    edges.slice(i + 1).map((to): [number, number] => [from, to]),
  );
}

/**
 * The boxes of the map that none of the cards covers: beside them, between
 * them, under them. Each box clear of the cards fits inside one of these,
 * grown until it meets a card or the map's edge, so its sides lie on their
 * edges, which are all it tries. With nothing clear, it's the whole map.
 */
export function roomsOf(
  cards: readonly Box[],
  width: number,
  height: number,
): Box[] {
  const xs = spansOf(edgesOf(cards, width, (card) => [card.left, card.right]));
  const ys = spansOf(edgesOf(cards, height, (card) => [card.top, card.bottom]));
  const rooms = xs.flatMap(([left, right]) =>
    ys.flatMap(([top, bottom]) => {
      const room = { left, top, right, bottom };
      return cards.some((card) => overlaps(card, room)) ? [] : [room];
    }),
  );
  return rooms.length > 0
    ? rooms
    : [{ left: 0, top: 0, right: width, bottom: height }];
}

/** The largest of the rooms the cards leave, the first of any the same size. */
export function largestOf(rooms: readonly Box[]): Box | null {
  let best: Box | null = null;
  for (const room of rooms) {
    if (!best || areaOf(room) > areaOf(best)) best = room;
  }
  return best;
}

/** A room, as how much of each of the map's edges is covered around it. */
export function coverOf(room: Box, width: number, height: number): Cover {
  return {
    top: room.top,
    right: width - room.right,
    bottom: height - room.bottom,
    left: room.left,
  };
}

/**
 * The rooms the cards leave of the map, as the camera keeps clear of them.
 * On a wide screen they're measured as the cards are laid out, an open
 * panel among them. On a narrow one there's one, under the search card,
 * and with a panel open, above the sheet at the foot.
 */
export function roomsOver(map: MapRef, wide: boolean, open = true): Box[] {
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  if (!wide) {
    const sheet = open ? Math.round(height * SHEET_SHARE) : 0;
    return [
      { left: 0, top: SEARCH_CARD, right: width, bottom: height - sheet },
    ];
  }
  return roomsOf(cardsOver(map, open), width, height);
}

/** What the cards cover, as all but the most room they leave: what a move lands in the middle of. */
export function panelCover(map: MapRef, wide: boolean, open = true): Cover {
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  const room = largestOf(roomsOver(map, wide, open));
  return room
    ? coverOf(room, width, height)
    : { top: 0, right: 0, bottom: 0, left: 0 };
}
