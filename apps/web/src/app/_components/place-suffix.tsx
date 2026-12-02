"use client";

import { type RefObject, useLayoutEffect, useState } from "react";

// The space between the first line and the rest, and the least room the
// rest needs before it's worth showing at all.
const GAP = 6;
const MIN_ROOM = 48;

let canvas: HTMLCanvasElement | null = null;

/** How wide `text` is, set in `input`'s own font. */
function widthIn(input: HTMLInputElement, text: string): number {
  canvas ??= document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return Number.POSITIVE_INFINITY;
  const style = getComputedStyle(input);
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  return context.measureText(text).width;
}

type Room = { left: number; width: number };

/** Where `box`'s input has room after `text`, measured from `box`'s edge, or null. */
function roomAfter(box: HTMLElement, text: string): Room | null {
  const input = box.querySelector("input");
  if (!input) return null;
  const style = getComputedStyle(input);
  const offset =
    input.getBoundingClientRect().left -
    box.getBoundingClientRect().left +
    input.clientLeft;
  const left =
    offset + Number.parseFloat(style.paddingLeft) + widthIn(input, text) + GAP;
  const end =
    offset + input.clientWidth - Number.parseFloat(style.paddingRight);
  return end - left >= MIN_ROOM ? { left, width: end - left } : null;
}

/** The room after `text` in `box`'s input, kept as the box is resized and its font loads. */
function useRoomAfter(box: RefObject<HTMLElement | null>, text: string) {
  const [room, setRoom] = useState<Room | null>(null);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => setRoom(roomAfter(element, text));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    void document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [box, text]);
  return room;
}

/**
 * The rest of a picked place's name, muted, after its first line in the
 * search box, so the line that matters reads first: "1 East Edenton
 * Street Raleigh, NC 27601". It's dropped where there's no room for it.
 * The input reads it out as its description, so `id` names it.
 */
export function PlaceSuffix({
  id,
  box,
  name,
  detail,
}: {
  id: string;
  /** What holds the search box, which this is placed in. */
  box: RefObject<HTMLElement | null>;
  name: string;
  detail: string;
}) {
  const room = useRoomAfter(box, name);
  return (
    <span
      id={id}
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 -translate-y-1/2 truncate text-base text-muted-foreground transition-opacity duration-150 ease-out starting:opacity-0 data-[room=false]:invisible sm:text-sm"
      data-room={room !== null}
      style={room ? { left: room.left, maxWidth: room.width } : undefined}
    >
      {detail}
    </span>
  );
}
